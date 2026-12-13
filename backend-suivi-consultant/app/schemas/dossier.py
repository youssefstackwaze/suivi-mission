import uuid
from datetime import date

from pydantic import BaseModel


class TacheResume(BaseModel):
    id: uuid.UUID
    libelle: str


class MoisResume(BaseModel):
    """Un mois de la frise chronologique d'une fiche."""

    id: uuid.UUID | None  # None si le mois n'a pas encore été déclaré
    mois: str  # AAAA-MM
    declare: bool  # une déclaration existe pour ce mois
    verrouille: bool
    taches: list[TacheResume]
    # Partie 2 — évaluation mensuelle (SuiviMensuel), vide si non renseignée
    realisations: list[str] = []
    vigilance: list[str] = []
    retour: str = ""
    perspectives: list[str] = []
    recommandation: str = ""


class FicheSuiviResume(BaseModel):
    """Partie 2 — section 1 : contexte global de la mission (Mission + FicheSuivi).

    L'évaluation (réalisations, vigilance, retour, perspectives, recommandation)
    est désormais mensuelle et portée par chaque MoisResume.
    """

    # Mission (modifiables depuis la partie 2)
    responsable_client: str
    interlocuteur_partenaire: str
    rythme: str
    # FicheSuivi
    dernier_point: date | None
    equipe: int | None


class FicheResume(BaseModel):
    """Une fiche = une mission du consultant."""

    id: uuid.UUID  # id Mission
    client: str
    partenaire: str | None
    lieu: str
    date_debut: date
    mois: list[MoisResume]
    a_fiche_suivi: bool  # la partie 2 (fiche de suivi IA) existe-t-elle ?
    suivi: FicheSuiviResume


class DossierConsultant(BaseModel):
    id: uuid.UUID  # id Utilisateur du consultant
    nom: str
    trigramme: str
    ia: str
    ia_id: uuid.UUID  # id Utilisateur de l'IA référent
    fiches: list[FicheResume]


# --------------------------- Corps des requêtes --------------------------- #

class EnregistrerTaches(BaseModel):
    """Liste des tâches saisies pour un mois (remplace l'existant)."""

    libelles: list[str]


class Verrouillage(BaseModel):
    verrouille: bool


class EnregistrerFicheSuivi(BaseModel):
    """Partie 2 — section 1 (contexte global) : champs Mission + FicheSuivi."""

    # Mission
    lieu: str = ""
    responsable_client: str = ""
    interlocuteur_partenaire: str = ""
    rythme: str = ""
    date_debut: date
    # FicheSuivi
    dernier_point: date | None = None
    equipe: int | None = None


class EnregistrerSuiviMensuel(BaseModel):
    """Partie 2 — section 2 : évaluation d'un mois donné (SuiviMensuel)."""

    realisations: list[str] = []
    vigilance: list[str] = []
    retour: str = ""
    perspectives: list[str] = []
    recommandation: str = ""
