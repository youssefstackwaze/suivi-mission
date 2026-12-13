import uuid

from pydantic import BaseModel, Field


# ------------------------- Configuration globale ------------------------- #

class ConfigurationLue(BaseModel):
    """Configuration globale renvoyée au front."""

    seuil_alerte_jours: int


class ConfigurationMaj(BaseModel):
    """Mise à jour de la configuration globale."""

    seuil_alerte_jours: int = Field(ge=1, le=3650)


# ------------------------- Référentiels ------------------------- #

class CreerReferentiel(BaseModel):
    """Ajout d'un client ou d'un partenaire au référentiel."""

    nom: str = Field(min_length=1, max_length=200)


class ReferentielResume(BaseModel):
    """Un client ou un partenaire référencé."""

    id: uuid.UUID
    nom: str
