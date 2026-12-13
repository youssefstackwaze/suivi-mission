import uuid
from datetime import date
from typing import Optional

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.consultant import Consultant


class Client(Base):
    __tablename__ = "Client"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    nom: Mapped[str] = mapped_column("name", String(200), unique=True)


class Partenaire(Base):
    __tablename__ = "Partner"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    nom: Mapped[str] = mapped_column("name", String(200), unique=True)


class Mission(Base):
    __tablename__ = "Mission"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    consultant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("Consultant.id", ondelete="CASCADE")
    )
    client_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("Client.id"))
    partenaire_id: Mapped[uuid.UUID | None] = mapped_column("partner_id", ForeignKey("Partner.id"))
    lieu: Mapped[str] = mapped_column("location", Text, default="")
    responsable_client: Mapped[str] = mapped_column("client_manager", Text, default="")
    interlocuteur_partenaire: Mapped[str] = mapped_column("partner_contact", Text, default="")
    rythme: Mapped[str] = mapped_column("pace", Text, default="")
    date_debut: Mapped[date] = mapped_column("start_date")
    date_fin: Mapped[date | None] = mapped_column("end_date")
    active: Mapped[bool] = mapped_column(default=True)

    consultant: Mapped[Consultant] = relationship(back_populates="missions")
    client: Mapped[Client] = relationship()
    partenaire: Mapped[Optional[Partenaire]] = relationship()
    fiche: Mapped[Optional["FicheSuivi"]] = relationship(  # noqa: F821
        back_populates="mission", cascade="all, delete-orphan"
    )
    mois: Mapped[list["MoisDeclare"]] = relationship(  # noqa: F821
        back_populates="mission", cascade="all, delete-orphan", order_by="MoisDeclare.mois"
    )
    suivis_mensuels: Mapped[list["SuiviMensuel"]] = relationship(  # noqa: F821
        back_populates="mission", cascade="all, delete-orphan", order_by="SuiviMensuel.mois"
    )
