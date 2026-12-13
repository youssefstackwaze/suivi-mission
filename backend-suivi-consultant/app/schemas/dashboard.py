import uuid
from datetime import date

from pydantic import BaseModel


class DashboardStats(BaseModel):
    """Cartes KPI du tableau de bord."""

    consultants_suivis: int
    total_fiches: int
    a_risque: int
    suivi_en_retard: int
    seuil_jours: int  # seuil d'alerte « suivi en retard » (configurable)


class DashboardConsultant(BaseModel):
    """Une ligne du tableau : état de suivi d'un consultant."""

    id: uuid.UUID  # id Utilisateur du consultant
    trigramme: str
    nom: str
    ia: str
    fiches: int  # nombre de missions actives (fiches de suivi actives)
    client: str | None  # mission courante
    partenaire: str | None
    autres_missions: int  # pour l'affichage « (+N autre) »
    mois_en_cours: bool  # True = mois courant déclaré (« Renseigné »)
    dernier_point: date | None  # dernier point IA de la fiche courante
    retard_jours: int | None  # renseigné si en retard (> seuil)
    il_y_a_jours: int | None  # sinon, jours depuis le dernier point


class DashboardData(BaseModel):
    stats: DashboardStats
    consultants: list[DashboardConsultant]
