"""Partie 2 — section « État de la mission & Recommandation », une par mois.

Rempli par l'ingénieur d'affaires. Indépendant de la déclaration de tâches
(table DeclaredMonth) : une mission peut avoir une évaluation pour un mois sans
que le consultant y ait déclaré de tâches, et inversement.
"""
import uuid

from sqlalchemy import ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mission import Mission


class SuiviMensuel(Base):
    __tablename__ = "MonthlyReview"
    __table_args__ = (
        UniqueConstraint("mission_id", "month", name="uq_suivi_mensuel_par_mission"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    mission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("Mission.id", ondelete="CASCADE")
    )
    mois: Mapped[str] = mapped_column("month", String(7))  # AAAA-MM, ex. 2026-12

    realisations: Mapped[list[str]] = mapped_column("achievements", ARRAY(Text), default=list)
    vigilance: Mapped[list[str]] = mapped_column("watchpoints", ARRAY(Text), default=list)
    retour: Mapped[str] = mapped_column("feedback", Text, default="")
    perspectives: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)
    recommandation: Mapped[str] = mapped_column("recommendation", Text, default="")

    mission: Mapped[Mission] = relationship(back_populates="suivis_mensuels")
