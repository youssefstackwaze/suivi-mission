"""Partie 2 : rempli par l'ingénieur d'affaires."""
import uuid
from datetime import date

from sqlalchemy import ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mission import Mission


class FicheSuivi(Base):
    __tablename__ = "TrackingSheet"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    mission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("Mission.id", ondelete="CASCADE"), unique=True
    )
    projet: Mapped[str] = mapped_column("project", Text, default="")
    poste: Mapped[str] = mapped_column("position", Text, default="")
    dernier_point: Mapped[date | None] = mapped_column("last_checkpoint")
    realisation_cle: Mapped[str] = mapped_column("key_achievement", Text, default="")
    equipe: Mapped[int | None] = mapped_column("team_size")
    # Les champs d'évaluation (réalisations, vigilance, retour, perspectives,
    # recommandation) sont désormais mensuels -> voir le modèle SuiviMensuel.

    mission: Mapped[Mission] = relationship(back_populates="fiche")
