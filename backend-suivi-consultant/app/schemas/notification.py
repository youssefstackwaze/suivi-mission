import uuid
from datetime import date

from pydantic import BaseModel


class Notification(BaseModel):
    """Alerte : une mission a besoin d'un point de suivi."""

    mission_id: uuid.UUID
    consultant_id: uuid.UUID  # id Utilisateur (pour ouvrir le dossier)
    consultant_nom: str
    trigramme: str
    client: str
    ia: str  # ingénieur d'affaires référent
    dernier_point: date | None  # None = aucun point de suivi réalisé
    jours: int  # jours écoulés depuis le dernier point (ou le début)
    seuil: int
