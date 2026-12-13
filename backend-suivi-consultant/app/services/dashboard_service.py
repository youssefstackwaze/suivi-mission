"""Calcul du tableau de bord global à partir du vrai modèle. Ne connaît pas HTTP.

Pour chaque consultant visible (selon le rôle), on détermine sa mission
« courante » (mission active la plus récente), puis l'état de suivi :
client/partenaire, mois déclaré, dernier point IA et retard éventuel.
"""
import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models import Consultant, Mission, Role
from app.schemas.dashboard import DashboardConsultant, DashboardData, DashboardStats
from app.schemas.utilisateur import UtilisateurConnecte
from app.services import administration_service


def _missions_actives(consultant: Consultant) -> list[Mission]:
    return [m for m in consultant.missions if m.active]


def _mission_courante(actives: list[Mission]) -> Mission | None:
    """La mission active la plus récente (par date de début)."""
    if not actives:
        return None
    return max(actives, key=lambda m: m.date_debut)


def _mission_en_retard(mission: Mission, aujourdhui: date, seuil: int) -> bool:
    """Mission active dont le point de suivi est en retard (même règle que les
    notifications) : jours écoulés depuis le dernier point (ou le début) >= seuil."""
    if not mission.active:
        return False
    reference = (mission.fiche.dernier_point if mission.fiche else None) or mission.date_debut
    return (aujourdhui - reference).days >= seuil


def construire_dashboard(db: Session, user: UtilisateurConnecte) -> DashboardData:
    seuil = administration_service.get_seuil_alerte(db)
    aujourdhui = date.today()
    mois_courant = aujourdhui.strftime("%Y-%m")

    requete = (
        select(Consultant)
        .where(Consultant.archive.is_(False))
        .options(
            joinedload(Consultant.utilisateur),
            joinedload(Consultant.ingenieur),
            selectinload(Consultant.missions).joinedload(Mission.client),
            selectinload(Consultant.missions).joinedload(Mission.partenaire),
            selectinload(Consultant.missions).joinedload(Mission.fiche),
            selectinload(Consultant.missions).selectinload(Mission.mois),
        )
    )

    # Filtrage par rôle : l'IA ne voit que ses consultants, le consultant que lui-même.
    if user.role == Role.business_engineer:
        requete = requete.where(Consultant.ingenieur_id == user.id)
    elif user.role == Role.consultant:
        requete = requete.where(Consultant.utilisateur_id == user.id)

    consultants = db.scalars(requete).unique().all()

    lignes: list[DashboardConsultant] = []
    total_fiches = 0
    a_risque = 0
    suivi_en_retard = 0

    for c in consultants:
        actives = _missions_actives(c)
        courante = _mission_courante(actives)
        total_fiches += len(actives)

        # « À risque » : au moins une mission active en retard de suivi
        # (même critère que les notifications).
        if any(_mission_en_retard(m, aujourdhui, seuil) for m in c.missions):
            a_risque += 1

        client = courante.client.nom if courante and courante.client else None
        partenaire = (
            courante.partenaire.nom if courante and courante.partenaire else None
        )
        mois_declare = bool(
            courante and any(mo.mois == mois_courant for mo in courante.mois)
        )

        dernier_point = (
            courante.fiche.dernier_point if courante and courante.fiche else None
        )
        retard_jours: int | None = None
        il_y_a_jours: int | None = None
        if dernier_point is not None:
            jours = (aujourdhui - dernier_point).days
            if jours > seuil:
                retard_jours = jours
                suivi_en_retard += 1
            else:
                il_y_a_jours = jours

        u = c.utilisateur
        ing = c.ingenieur
        lignes.append(
            DashboardConsultant(
                id=u.id,
                trigramme=c.trigramme,
                nom=f"{u.prenom} {u.nom}",
                ia=f"{ing.prenom} {ing.nom}",
                fiches=len(actives),
                client=client,
                partenaire=partenaire,
                autres_missions=max(0, len(actives) - 1),
                mois_en_cours=mois_declare,
                dernier_point=dernier_point,
                retard_jours=retard_jours,
                il_y_a_jours=il_y_a_jours,
            )
        )

    lignes.sort(key=lambda l: l.nom.lower())

    stats = DashboardStats(
        consultants_suivis=len(consultants),
        total_fiches=total_fiches,
        a_risque=a_risque,
        suivi_en_retard=suivi_en_retard,
        seuil_jours=seuil,
    )
    return DashboardData(stats=stats, consultants=lignes)
