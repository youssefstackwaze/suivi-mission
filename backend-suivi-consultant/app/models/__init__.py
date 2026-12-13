"""Importe toutes les tables, pour qu'Alembic et SQLAlchemy les connaissent."""
from app.models.utilisateur import Auth, Role, Utilisateur
from app.models.consultant import Consultant
from app.models.mission import Client, Mission, Partenaire
from app.models.fiche_suivi import FicheSuivi
from app.models.mois import MoisDeclare, Tache
from app.models.suivi_mensuel import SuiviMensuel
from app.models.configuration import Configuration

__all__ = [
    "Auth", "Role", "Utilisateur", "Consultant", "Client", "Mission",
    "Partenaire", "FicheSuivi", "MoisDeclare", "Tache", "SuiviMensuel",
    "Configuration",
]
