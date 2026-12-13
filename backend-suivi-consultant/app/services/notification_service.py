"""Notifications : missions dont le point de suivi est en retard. Pas de HTTP.

Une mission active déclenche une notification quand le temps écoulé depuis le
dernier point de suivi interne (ou, à défaut, depuis le début de mission) atteint
le seuil d'alerte configurable (« Suivi en retard », 45 jours par défaut).
"""
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models import Consultant, Mission, Role
from app.schemas.notification import Notification
from app.schemas.utilisateur import UtilisateurConnecte
from app.services import administration_service


def lister_notifications(db: Session, user: UtilisateurConnecte) -> list[Notification]:
    seuil = administration_service.get_seuil_alerte(db)
    aujourdhui = date.today()

    requete = (
        select(Consultant)
        .where(Consultant.archive.is_(False))
        .options(
            joinedload(Consultant.utilisateur),
            joinedload(Consultant.ingenieur),
            selectinload(Consultant.missions).joinedload(Mission.client),
            selectinload(Consultant.missions).joinedload(Mission.fiche),
        )
    )
    if user.role == Role.business_engineer:
        requete = requete.where(Consultant.ingenieur_id == user.id)
    elif user.role == Role.consultant:
        return []  # les consultants ne reçoivent pas ces alertes

    notifications: list[Notification] = []
    for c in db.scalars(requete).unique().all():
        u = c.utilisateur
        ing = c.ingenieur
        for m in c.missions:
            if not m.active:
                continue
            dernier_point = m.fiche.dernier_point if m.fiche else None
            reference = dernier_point or m.date_debut
            jours = (aujourdhui - reference).days
            if jours >= seuil:
                notifications.append(
                    Notification(
                        mission_id=m.id,
                        consultant_id=u.id,
                        consultant_nom=f"{u.prenom} {u.nom}",
                        trigramme=c.trigramme,
                        client=m.client.nom if m.client else "",
                        ia=f"{ing.prenom} {ing.nom}",
                        dernier_point=dernier_point,
                        jours=jours,
                        seuil=seuil,
                    )
                )

    notifications.sort(key=lambda n: n.jours, reverse=True)
    return notifications
