"""Partie 1 : rempli par le consultant."""
import uuid

from sqlalchemy import ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mission import Mission


class MoisDeclare(Base):
    __tablename__ = "DeclaredMonth"
    __table_args__ = (UniqueConstraint("mission_id", "month", name="uq_mois_par_mission"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    mission_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("Mission.id", ondelete="CASCADE"))
    mois: Mapped[str] = mapped_column("month", String(7))  # format AAAA-MM, ex. 2026-11
    verrouille: Mapped[bool] = mapped_column("locked", default=False)

    mission: Mapped[Mission] = relationship(back_populates="mois")
    taches: Mapped[list["Tache"]] = relationship(
        back_populates="mois", cascade="all, delete-orphan", order_by="Tache.ordre"
    )


class Tache(Base):
    __tablename__ = "Task"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    mois_id: Mapped[uuid.UUID] = mapped_column("month_id", ForeignKey("DeclaredMonth.id", ondelete="CASCADE"))
    libelle: Mapped[str] = mapped_column("label", Text)
    ordre: Mapped[int] = mapped_column("order_index", default=0)

    mois: Mapped[MoisDeclare] = relationship(back_populates="taches")
