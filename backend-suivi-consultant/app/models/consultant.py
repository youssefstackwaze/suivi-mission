import uuid

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.utilisateur import Utilisateur


class Consultant(Base):
    __tablename__ = "Consultant"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    utilisateur_id: Mapped[uuid.UUID] = mapped_column(
        "user_id", ForeignKey("Users.id", ondelete="CASCADE"), unique=True
    )
    ingenieur_id: Mapped[uuid.UUID] = mapped_column("engineer_id", ForeignKey("Users.id"))
    trigramme: Mapped[str] = mapped_column("trigram", String(4))
    archive: Mapped[bool] = mapped_column("archived", default=False)

    # Deux liens vers Utilisateur : il faut préciser quelle colonne sert à chacun
    utilisateur: Mapped[Utilisateur] = relationship(foreign_keys="Consultant.utilisateur_id")
    ingenieur: Mapped[Utilisateur] = relationship(foreign_keys="Consultant.ingenieur_id")
    missions: Mapped[list["Mission"]] = relationship(  # noqa: F821
        back_populates="consultant",
        cascade="all, delete-orphan",
        passive_deletes=True,  # la BDD gère la cascade (FK Mission.consultant_id ON DELETE CASCADE)
    )
