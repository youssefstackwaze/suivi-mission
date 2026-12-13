import uuid

from pydantic import BaseModel

from app.models import Role


class UtilisateurConnecte(BaseModel):
    """Ce que l'API sait de la personne connectée."""

    id: uuid.UUID
    prenom: str
    nom: str
    email: str
    role: Role


class CreerIngenieurAffaires(BaseModel):
    """Corps de la requête de création d'un ingénieur d'affaires."""

    prenom: str
    nom: str
    email: str


class IngenieurAffairesCree(BaseModel):
    """Ingénieur d'affaires créé (utilisateur Clerk créé + enregistré en base)."""

    id: uuid.UUID
    prenom: str
    nom: str
    email: str
    role: Role
    clerk_user_id: str
    email_envoye: bool


class ModifierUtilisateur(BaseModel):
    """Champs modifiables d'un compte (tous optionnels)."""

    prenom: str | None = None
    nom: str | None = None
    email: str | None = None
    ingenieur_id: uuid.UUID | None = None  # réassignation de l'IA (consultant)


class ModifierProfil(BaseModel):
    """Champs que la personne connectée peut modifier elle-même (tous optionnels)."""

    prenom: str | None = None
    nom: str | None = None
    email: str | None = None


class Blocage(BaseModel):
    """Bloquer (True) ou débloquer (False) un compte."""

    bloque: bool


class IngenieurAffairesResume(BaseModel):
    """Ingénieur d'affaires : liste déroulante (assignation) + affichage de la page."""

    id: uuid.UUID
    prenom: str
    nom: str
    email: str
    actif: bool



