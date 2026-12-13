"""Dossier consultant : lecture complète + saisie des tâches et verrouillage (Partie 1).

Accès par rôle :
- super admin : tous les dossiers ;
- ingénieur d'affaires : uniquement ses propres consultants ;
- consultant : uniquement son propre dossier, et il ne peut écrire que la
  Partie 1 (tâches / verrouillage). La Partie 2 (fiche de suivi) reste réservée
  au super admin et à l'ingénieur d'affaires.
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies import require_roles
from app.models import Consultant, Role
from app.schemas.dossier import (
    DossierConsultant,
    EnregistrerFicheSuivi,
    EnregistrerSuiviMensuel,
    EnregistrerTaches,
    FicheSuiviResume,
    MoisResume,
    TacheResume,
    Verrouillage,
)
from app.schemas.utilisateur import UtilisateurConnecte
from app.services import dossier_service, mission_service

router = APIRouter(tags=["Dossier"])


def _mois_en_resume(md) -> MoisResume:
    return MoisResume(
        id=md.id,
        mois=md.mois,
        declare=True,
        verrouille=md.verrouille,
        taches=[TacheResume(id=t.id, libelle=t.libelle) for t in md.taches],
    )


def _verifier_acces_consultant(
    db: Session, utilisateur_id: uuid.UUID, user: UtilisateurConnecte
):
    """Contrôle d'accès au dossier selon le rôle de l'appelant."""
    if user.role == Role.super_admin:
        return
    if user.role == Role.consultant:
        if utilisateur_id != user.id:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Accès non autorisé à ce dossier."
            )
        return
    # Ingénieur d'affaires : uniquement ses propres consultants.
    consultant = db.scalar(
        select(Consultant).where(Consultant.utilisateur_id == utilisateur_id)
    )
    if consultant is None or consultant.ingenieur_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Accès non autorisé à ce dossier.")


def _verifier_acces_mission(db: Session, mission_id: uuid.UUID, user: UtilisateurConnecte):
    """Vérifie que la mission existe et que l'appelant y a droit (selon son rôle)."""
    mission = mission_service.trouver_mission(db, mission_id)
    if mission is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable.")
    consultant = mission.consultant
    if user.role == Role.super_admin:
        return mission
    if user.role == Role.consultant:
        if consultant.utilisateur_id != user.id:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Accès non autorisé à cette mission."
            )
        return mission
    # Ingénieur d'affaires
    if consultant.ingenieur_id != user.id:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Accès non autorisé à cette mission."
        )
    return mission


@router.get("/consultants/{utilisateur_id}/dossier", response_model=DossierConsultant)
def lire_dossier(
    utilisateur_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer, Role.consultant)
    ),
):
    _verifier_acces_consultant(db, utilisateur_id, user)
    try:
        return dossier_service.construire_dossier(db, utilisateur_id)
    except dossier_service.ConsultantIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Consultant introuvable.")


@router.put("/missions/{mission_id}/mois/{mois}/taches", response_model=MoisResume)
def enregistrer_taches(
    mission_id: uuid.UUID,
    mois: str,
    payload: EnregistrerTaches,
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer, Role.consultant)
    ),
):
    _verifier_acces_mission(db, mission_id, user)
    try:
        md = dossier_service.enregistrer_taches(db, mission_id, mois, payload.libelles)
    except dossier_service.MissionIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable.")
    except dossier_service.MoisVerrouille:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ce mois est verrouillé.")
    db.commit()
    db.refresh(md)
    return _mois_en_resume(md)


@router.put("/missions/{mission_id}/fiche-suivi", response_model=FicheSuiviResume)
def enregistrer_fiche_suivi(
    mission_id: uuid.UUID,
    payload: EnregistrerFicheSuivi,
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer)
    ),
):
    # La Partie 2 n'est accessible ni en lecture-écriture au consultant (bloqué par
    # require_roles). On vérifie en plus que l'IA est bien responsable de la mission.
    _verifier_acces_mission(db, mission_id, user)
    try:
        mission = dossier_service.enregistrer_fiche_suivi(db, mission_id, payload)
    except dossier_service.MissionIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable.")
    db.commit()
    db.refresh(mission)
    return dossier_service.construire_suivi_resume(mission)


@router.put("/missions/{mission_id}/mois/{mois}/suivi", response_model=EnregistrerSuiviMensuel)
def enregistrer_suivi_mensuel(
    mission_id: uuid.UUID,
    mois: str,
    payload: EnregistrerSuiviMensuel,
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer)
    ),
):
    """Partie 2 — section 2 : évaluation d'un mois donné (réservé IA / super admin)."""
    _verifier_acces_mission(db, mission_id, user)
    try:
        sm = dossier_service.enregistrer_suivi_mensuel(db, mission_id, mois, payload)
    except dossier_service.MissionIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable.")
    db.commit()
    db.refresh(sm)
    return EnregistrerSuiviMensuel(
        realisations=list(sm.realisations or []),
        vigilance=list(sm.vigilance or []),
        retour=sm.retour or "",
        perspectives=list(sm.perspectives or []),
        recommandation=sm.recommandation or "",
    )


@router.patch("/missions/{mission_id}/mois/{mois}/verrouillage", response_model=MoisResume)
def verrouiller_mois(
    mission_id: uuid.UUID,
    mois: str,
    payload: Verrouillage,
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer, Role.consultant)
    ),
):
    _verifier_acces_mission(db, mission_id, user)
    try:
        md = dossier_service.definir_verrouillage(db, mission_id, mois, payload.verrouille)
    except dossier_service.MissionIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable.")
    db.commit()
    db.refresh(md)
    return _mois_en_resume(md)
