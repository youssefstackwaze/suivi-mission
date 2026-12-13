"""Configuration globale de l'application, stockée en clé/valeur.

Une seule table pour tous les paramètres globaux (ex. le seuil d'alerte
« suivi en retard »). Ajouter un paramètre = une nouvelle ligne, pas une
nouvelle colonne ni une migration.
"""
from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Configuration(Base):
    __tablename__ = "Configuration"

    cle: Mapped[str] = mapped_column("key", String(100), primary_key=True)
    valeur: Mapped[str] = mapped_column("value", Text)
