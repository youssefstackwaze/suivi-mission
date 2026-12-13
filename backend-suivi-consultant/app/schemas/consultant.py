import uuid

from pydantic import BaseModel

from app.models import Role


class CreerConsultant(BaseModel):
    """Corps de la requête de création d'un consultant."""

    prenom: str
    nom: str
    email: str
    ingenieur_id: uuid.UUID  # l'ingénieur d'affaires assigné (id Utilisateur)


class ConsultantCree(BaseModel):
    """Consultant créé (utilisateur Clerk créé + enregistré en base)."""

    id: uuid.UUID
    prenom: str
    nom: str
    email: str
    role: Role
    clerk_user_id: str
    trigramme: str
    ingenieur_id: uuid.UUID
    email_envoye: bool


class ConsultantResume(BaseModel):
    """Consultant pour l'affichage de la page (lu depuis la base)."""

    id: uuid.UUID
    prenom: str
    nom: str
    email: str
    trigramme: str
    ingenieur_id: uuid.UUID
    ingenieur_nom: str
    actif: bool
