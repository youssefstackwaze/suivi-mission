"""Vérification des jetons Clerk. Ne connaît ni la base de données ni FastAPI."""
import jwt
from jwt import PyJWKClient

from app.core.config import settings

# Télécharge les clés publiques de Clerk au premier appel, puis les garde en mémoire
jwks_client = PyJWKClient(settings.clerk_jwks_url, cache_keys=True)


class JetonInvalide(Exception):
    """Le jeton est faux, expiré ou ne vient pas du bon site."""


def verifier_jeton_clerk(jeton: str) -> str:
    """Vérifie le jeton Clerk et renvoie l'identifiant Clerk de l'utilisateur (sub)."""
    try:
        # 1. Trouve la clé publique qui correspond à ce jeton
        cle = jwks_client.get_signing_key_from_jwt(jeton).key

        # 2. Vérifie la signature, l'expiration et l'émetteur
        contenu = jwt.decode(
            jeton,
            cle,
            algorithms=["RS256"],
            issuer=settings.clerk_issuer,
            options={"require": ["exp", "iat", "iss", "sub"]},
            leeway=5,  # tolère 5 secondes de décalage d'horloge
        )
    except jwt.PyJWTError as e:
        raise JetonInvalide("Jeton invalide ou expiré") from e

    # 3. Vérifie que la requête vient bien de ton front-end
    azp = contenu.get("azp")
    if azp is not None and azp not in settings.clerk_authorized_parties:
        raise JetonInvalide("Origine non autorisée")

    # 4. Renvoie l'identifiant Clerk, ex. « user_2abcXYZ »
    return contenu["sub"]
