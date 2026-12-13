import enum
import uuid
from typing import Optional

from sqlalchemy import Enum, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Role(str, enum.Enum):
    super_admin = "super_admin"
    business_engineer = "business_engineer"
    consultant = "consultant"


class Utilisateur(Base):
    __tablename__ = "Users"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    prenom: Mapped[str] = mapped_column("firstname", String(100))
    nom: Mapped[str] = mapped_column("lastname", String(100))
    actif: Mapped[bool] = mapped_column("active", default=False)

    auth: Mapped[Optional["Auth"]] = relationship(back_populates="utilisateur")


class Auth(Base):
    __tablename__ = "Auth"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    utilisateur_id: Mapped[uuid.UUID] = mapped_column(
        "user_id", ForeignKey("Users.id", ondelete="CASCADE"), unique=True
    )
    # Vide tant que la personne n'a pas accepté son invitation Clerk
    clerk_user_id: Mapped[str | None] = mapped_column(String(64), unique=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    role: Mapped[Role] = mapped_column(Enum(Role, name="role"))

    utilisateur: Mapped[Utilisateur] = relationship(back_populates="auth")
