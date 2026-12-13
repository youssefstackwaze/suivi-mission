"""Logique métier liée aux missions. Ne connaît pas HTTP.

Flush sans commit : l'appelant (router) valide (db.commit()) ou annule.
"""
import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import Client, Consultant, Mission, Partenaire


class ConsultantIntrouvable(Exception):
    """Aucun consultant pour cet id Utilisateur."""


class ClientIntrouvable(Exception):
    """Aucun client pour cet id."""


class PartenaireIntrouvable(Exception):
    """Aucun partenaire pour cet id."""


class MissionIntrouvable(Exception):
    """Aucune mission pour cet id."""


def trouver_mission(db: Session, mission_id: uuid.UUID) -> Mission | None:
    """Charge une mission avec son consultant (pour le contrôle d'accès)."""
    return db.scalar(
        select(Mission).where(Mission.id == mission_id).options(joinedload(Mission.consultant))
    )


def supprimer_mission(db: Session, mission_id: uuid.UUID) -> None:
    """Supprime une mission (et, par cascade, sa fiche de suivi, ses mois et tâches)."""
    mission = db.get(Mission, mission_id)
    if mission is None:
        raise MissionIntrouvable()
    db.delete(mission)
    db.flush()


def creer_mission(
    db: Session,
    consultant_utilisateur_id: uuid.UUID,
    client_id: uuid.UUID,
    partenaire_id: uuid.UUID | None,
    date_debut: date,
    lieu: str,
) -> Mission:
    """Crée une mission active. `consultant_utilisateur_id` est l'id Utilisateur
    (ce que le front connaît) ; on le résout vers le Consultant correspondant."""
    consultant = db.scalar(
        select(Consultant).where(Consultant.utilisateur_id == consultant_utilisateur_id)
    )
    if consultant is None:
        raise ConsultantIntrouvable()

    if db.get(Client, client_id) is None:
        raise ClientIntrouvable()

    if partenaire_id is not None and db.get(Partenaire, partenaire_id) is None:
        raise PartenaireIntrouvable()

    mission = Mission(
        consultant_id=consultant.id,
        client_id=client_id,
        partenaire_id=partenaire_id,
        date_debut=date_debut,
        lieu=lieu or "",
        active=True,
    )
    db.add(mission)
    db.flush()
    return mission
