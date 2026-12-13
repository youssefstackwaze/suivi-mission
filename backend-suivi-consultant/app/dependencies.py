"""Dépendances FastAPI partagées par les routers : session, utilisateur connecté, rôles."""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import JetonInvalide, verifier_jeton_clerk
from app.db.session import get_db
from app.schemas.utilisateur import UtilisateurConnecte
from app.services import utilisateur_service
from app.models import Role
# Lit l'en-tête « Authorization: Bearer <jeton> » et ajoute le bouton « Authorize » dans /docs
bearer = HTTPBearer(auto_error=False)


def _non_authentifie(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=message,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> UtilisateurConnecte:
    """Vérifie le jeton, puis retrouve la personne et son rôle."""
    if credentials is None:
        raise _non_authentifie("Jeton manquant")

    try:
        clerk_user_id = verifier_jeton_clerk(credentials.credentials)
    except JetonInvalide as e:
        raise _non_authentifie(str(e))

    try:
        return utilisateur_service.trouver_par_clerk_id(db, clerk_user_id)
    except utilisateur_service.CompteInaccessible:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Compte inconnu ou désactivé")


def require_roles(*roles:Role):
    def guards(user:UtilisateurConnecte=Depends(get_current_user)):
        if user.role not in roles:
            raise HTTPException(403,"Action non autorisèe")
        return user
    return guards


        