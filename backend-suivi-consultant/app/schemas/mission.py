import uuid
from datetime import date

from pydantic import BaseModel


class CreerMission(BaseModel):
    """Création d'une fiche de mission depuis le tableau de bord."""

    consultant_id: uuid.UUID  # id Utilisateur du consultant concerné
    client_id: uuid.UUID
    partenaire_id: uuid.UUID | None = None
    date_debut: date
    lieu: str = ""


class MissionCree(BaseModel):
    """Mission créée."""

    id: uuid.UUID
    consultant_id: uuid.UUID  # Consultant.id
    client_id: uuid.UUID
    partenaire_id: uuid.UUID | None
    date_debut: date
    lieu: str
