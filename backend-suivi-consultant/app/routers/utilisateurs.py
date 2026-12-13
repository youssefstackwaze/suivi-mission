import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies import get_current_user, require_roles
from app.schemas.consultant import ConsultantCree, ConsultantResume, CreerConsultant
from app.schemas.utilisateur import (
    Blocage,
    CreerIngenieurAffaires,
    IngenieurAffairesCree,
    IngenieurAffairesResume,
    ModifierProfil,
    ModifierUtilisateur,
    UtilisateurConnecte,
)
from app.services import clerk_service, consultant_service, email_service, utilisateur_service
from app.models import Role

router = APIRouter(tags=["Utilisateurs"])


def _envoyer_bienvenue(email: str, prenom: str, role_label: str) -> bool:
    """Envoie l'e-mail de bienvenue (best-effort). Renvoie True s'il est parti."""
    try:
        email_service.envoyer_bienvenue(email, prenom, role_label)
        return True
    except email_service.EmailNonConfigure:
        return False  # SMTP non configuré : on ne bloque pas la création
    except email_service.EnvoiEmailEchoue as e:
        print(f"[bienvenue] e-mail non envoyé à {email} : {e}")
        return False


@router.get("/login", response_model=UtilisateurConnecte)
def moi(user: UtilisateurConnecte = Depends(get_current_user)):
    return user


@router.get("/superadmin")
def zone_super_admin(user: UtilisateurConnecte = Depends(require_roles(Role.super_admin))):
    return {"message": f"Bienvenue {user.prenom}, tu es bien super_admin."}


@router.patch("/me/profil", response_model=UtilisateurConnecte)
def modifier_mon_profil(
    payload: ModifierProfil,
    db: Session = Depends(get_db),
    moi: UtilisateurConnecte = Depends(get_current_user),
):
    """La personne connectée modifie son propre prénom/nom/e-mail (+ synchro Clerk).

    Le mot de passe n'est PAS géré ici : il est modifié côté client via Clerk.
    """
    email_change = payload.email is not None and payload.email != moi.email
    if email_change and utilisateur_service.email_existe(db, payload.email):
        raise HTTPException(status.HTTP_409_CONFLICT, "Cet e-mail est déjà utilisé.")

    try:
        auth = utilisateur_service.modifier(
            db, moi.id, payload.prenom, payload.nom, payload.email, None
        )
    except utilisateur_service.CompteIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Compte introuvable.")

    if auth.clerk_user_id:
        try:
            if payload.prenom is not None or payload.nom is not None:
                clerk_service.modifier_utilisateur(
                    auth.clerk_user_id, auth.utilisateur.prenom, auth.utilisateur.nom
                )
            if email_change:
                clerk_service.modifier_email_utilisateur(auth.clerk_user_id, payload.email)
        except clerk_service.ClerkErreur as e:
            db.rollback()
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, f"Synchro Clerk échouée : {e}")

    db.commit()
    u = auth.utilisateur
    return UtilisateurConnecte(
        id=u.id, prenom=u.prenom, nom=u.nom, email=auth.email, role=auth.role
    )


@router.post(
    "/ingenieurs-affaires",
    response_model=IngenieurAffairesCree,
    status_code=status.HTTP_201_CREATED,
)
def creer_ingenieur_affaires(
    payload: CreerIngenieurAffaires,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    """Le super admin crée un ingénieur d'affaires : d'abord dans Clerk, puis en base."""
    if utilisateur_service.email_existe(db, payload.email):
        raise HTTPException(status.HTTP_409_CONFLICT, "Cet e-mail est déjà utilisé.")

    # 1. Créer d'abord l'utilisateur dans Clerk — on a besoin de son id en base.
    try:
        clerk_user_id = clerk_service.creer_utilisateur(
            payload.email, payload.prenom, payload.nom
        )
    except clerk_service.ClerkErreur as e:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, f"Création Clerk échouée : {e}")

    # 2. Enregistrer en base avec le clerk_user_id. Si ça échoue, on supprime
    #    l'utilisateur côté Clerk pour ne pas laisser d'orphelin.
    try:
        auth = utilisateur_service.preparer_business_engineer(
            db, payload.prenom, payload.nom, payload.email, clerk_user_id
        )
        db.commit()
    except Exception:
        db.rollback()
        try:
            clerk_service.supprimer_utilisateur(clerk_user_id)
        except clerk_service.ClerkErreur:
            pass
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Enregistrement en base impossible (e-mail déjà utilisé ?).",
        )

    db.refresh(auth)
    u = auth.utilisateur
    email_envoye = _envoyer_bienvenue(auth.email, u.prenom, "ingénieur d'affaires")
    return IngenieurAffairesCree(
        id=u.id,
        prenom=u.prenom,
        nom=u.nom,
        email=auth.email,
        role=auth.role,
        clerk_user_id=clerk_user_id,
        email_envoye=email_envoye,
    )


@router.get("/ingenieurs-affaires", response_model=list[IngenieurAffairesResume])
def lister_ingenieurs_affaires(
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    """Liste des ingénieurs d'affaires (pour assigner un consultant)."""
    return [
        IngenieurAffairesResume(
            id=a.utilisateur.id,
            prenom=a.utilisateur.prenom,
            nom=a.utilisateur.nom,
            email=a.email,
            actif=a.utilisateur.actif,
        )
        for a in utilisateur_service.lister_business_engineers(db)
    ]


@router.get("/consultants", response_model=list[ConsultantResume])
def lister_consultants(
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer)
    ),
):
    """Liste des consultants. L'ingénieur d'affaires ne voit que les siens ;
    le super admin les voit tous."""
    filtre_ia = user.id if user.role == Role.business_engineer else None
    resultats: list[ConsultantResume] = []
    for c in consultant_service.lister_consultants(db, filtre_ia):
        u = c.utilisateur
        ing = c.ingenieur
        resultats.append(
            ConsultantResume(
                id=u.id,
                prenom=u.prenom,
                nom=u.nom,
                email=u.auth.email if u.auth else "",
                trigramme=c.trigramme,
                ingenieur_id=c.ingenieur_id,
                ingenieur_nom=f"{ing.prenom} {ing.nom}",
                actif=u.actif,
            )
        )
    return resultats


# ------------------------------------------------------------------ #
# Actions sur un compte (IA ou consultant), par id Utilisateur        #
# ------------------------------------------------------------------ #


@router.patch("/utilisateurs/{utilisateur_id}")
def modifier_utilisateur(
    utilisateur_id: uuid.UUID,
    payload: ModifierUtilisateur,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    """Modifie prénom/nom/e-mail (+ IA assigné pour un consultant) ; synchro Clerk."""
    try:
        auth = utilisateur_service.modifier(
            db,
            utilisateur_id,
            payload.prenom,
            payload.nom,
            payload.email,
            payload.ingenieur_id,
        )
    except utilisateur_service.CompteIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Compte introuvable.")

    if auth.clerk_user_id and (payload.prenom is not None or payload.nom is not None):
        try:
            clerk_service.modifier_utilisateur(
                auth.clerk_user_id, auth.utilisateur.prenom, auth.utilisateur.nom
            )
        except clerk_service.ClerkErreur as e:
            db.rollback()
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, f"Synchro Clerk échouée : {e}")

    db.commit()
    return {"ok": True}


@router.patch("/utilisateurs/{utilisateur_id}/blocage")
def bloquer_utilisateur(
    utilisateur_id: uuid.UUID,
    payload: Blocage,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    """Bloque (bloque=True) ou débloque (bloque=False) un compte : actif + ban Clerk."""
    try:
        auth = utilisateur_service.definir_actif(db, utilisateur_id, not payload.bloque)
    except utilisateur_service.CompteIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Compte introuvable.")

    if auth.clerk_user_id:
        try:
            if payload.bloque:
                clerk_service.bannir_utilisateur(auth.clerk_user_id)
            else:
                clerk_service.debannir_utilisateur(auth.clerk_user_id)
        except clerk_service.ClerkErreur as e:
            db.rollback()
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, f"Synchro Clerk échouée : {e}")

    db.commit()
    return {"ok": True, "bloque": payload.bloque}


@router.delete("/utilisateurs/{utilisateur_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_utilisateur(
    utilisateur_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    """Supprime un compte (base + Clerk). Refuse un IA qui a encore des consultants."""
    try:
        clerk_user_id = utilisateur_service.supprimer(db, utilisateur_id)
    except utilisateur_service.CompteIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Compte introuvable.")
    except utilisateur_service.ConsultantsAssignes:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Des consultants sont assignés à cet ingénieur d'affaires : réassigne-les d'abord.",
        )

    db.commit()

    # Base nettoyée : on supprime ensuite côté Clerk (au mieux).
    if clerk_user_id:
        try:
            clerk_service.supprimer_utilisateur(clerk_user_id)
        except clerk_service.ClerkErreur:
            pass

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/consultants",
    response_model=ConsultantCree,
    status_code=status.HTTP_201_CREATED,
)
def creer_consultant(
    payload: CreerConsultant,
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer)
    ),
):
    """Crée un consultant (Clerk d'abord, puis base). Le super admin choisit l'IA
    assigné ; un ingénieur d'affaires ne peut créer un consultant que pour lui-même."""
    # Un IA ne peut assigner le consultant qu'à lui-même (il ignore le champ envoyé).
    ingenieur_id = (
        user.id if user.role == Role.business_engineer else payload.ingenieur_id
    )
    if not utilisateur_service.ingenieur_existe(db, ingenieur_id):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Ingénieur d'affaires introuvable."
        )
    if utilisateur_service.email_existe(db, payload.email):
        raise HTTPException(status.HTTP_409_CONFLICT, "Cet e-mail est déjà utilisé.")

    # 1. Créer d'abord l'utilisateur dans Clerk.
    try:
        clerk_user_id = clerk_service.creer_utilisateur(
            payload.email, payload.prenom, payload.nom
        )
    except clerk_service.ClerkErreur as e:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, f"Création Clerk échouée : {e}")

    # 2. Enregistrer en base ; rollback + suppression Clerk si l'insert échoue.
    trigramme = consultant_service.trigramme_depuis_nom(payload.prenom, payload.nom)
    try:
        consultant = consultant_service.preparer_consultant(
            db,
            payload.prenom,
            payload.nom,
            payload.email,
            clerk_user_id,
            ingenieur_id,
            trigramme,
        )
        db.commit()
    except Exception:
        db.rollback()
        try:
            clerk_service.supprimer_utilisateur(clerk_user_id)
        except clerk_service.ClerkErreur:
            pass
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Enregistrement en base impossible (e-mail déjà utilisé ?).",
        )

    db.refresh(consultant)
    u = consultant.utilisateur
    email_envoye = _envoyer_bienvenue(payload.email, u.prenom, "consultant")
    return ConsultantCree(
        id=u.id,
        prenom=u.prenom,
        nom=u.nom,
        email=payload.email,
        role=Role.consultant,
        clerk_user_id=clerk_user_id,
        trigramme=consultant.trigramme,
        ingenieur_id=consultant.ingenieur_id,
        email_envoye=email_envoye,
    )
