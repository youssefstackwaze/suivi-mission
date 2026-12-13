"""Missions (fiches de mission). Création/suppression/export : super admin et IA."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies import require_roles
from app.models import Role
from app.schemas.mission import CreerMission, MissionCree
from app.schemas.utilisateur import UtilisateurConnecte
from app.services import export_service, mission_service

router = APIRouter(tags=["Missions"])

DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def _mission_accessible(db: Session, mission_id: uuid.UUID, user: UtilisateurConnecte):
    """Charge la mission ; un IA n'agit que sur ses consultants, un consultant que sur lui-même."""
    mission = mission_service.trouver_mission(db, mission_id)
    if mission is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable.")
    consultant = mission.consultant
    if user.role == Role.super_admin:
        return mission
    if user.role == Role.consultant:
        if consultant.utilisateur_id != user.id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Accès non autorisé à cette mission.")
        return mission
    # Ingénieur d'affaires
    if consultant.ingenieur_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Accès non autorisé à cette mission.")
    return mission


@router.post("/missions", response_model=MissionCree, status_code=status.HTTP_201_CREATED)
def creer_mission(
    payload: CreerMission,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer)
    ),
):
    try:
        mission = mission_service.creer_mission(
            db,
            payload.consultant_id,
            payload.client_id,
            payload.partenaire_id,
            payload.date_debut,
            payload.lieu,
        )
    except mission_service.ConsultantIntrouvable:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Consultant introuvable.")
    except mission_service.ClientIntrouvable:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Client introuvable.")
    except mission_service.PartenaireIntrouvable:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Partenaire introuvable.")

    db.commit()
    return MissionCree(
        id=mission.id,
        consultant_id=mission.consultant_id,
        client_id=mission.client_id,
        partenaire_id=mission.partenaire_id,
        date_debut=mission.date_debut,
        lieu=mission.lieu,
    )


@router.delete("/missions/{mission_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_mission(
    mission_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer)
    ),
):
    """Supprime une fiche de mission (et, par cascade, fiche de suivi, mois et tâches)."""
    _mission_accessible(db, mission_id, user)
    mission_service.supprimer_mission(db, mission_id)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/missions/{mission_id}/export")
def exporter_mission(
    mission_id: uuid.UUID,
    format: str = "docx",
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer, Role.consultant)
    ),
):
    """Exporte la fiche de mission au format Word (.docx) ou PDF (?format=pdf).

    Le consultant ne peut exporter que SES propres fiches (contrôlé par _mission_accessible).
    """
    _mission_accessible(db, mission_id, user)
    try:
        if format == "pdf":
            contenu, nom = export_service.generer_pdf(db, mission_id)
            media = "application/pdf"
        else:
            contenu, nom = export_service.generer_docx(db, mission_id)
            media = DOCX
    except export_service.MissionIntrouvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable.")
    return Response(
        content=contenu,
        media_type=media,
        headers={"Content-Disposition": f'attachment; filename="{nom}"'},
    )
