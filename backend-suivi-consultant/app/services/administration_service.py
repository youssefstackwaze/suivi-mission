"""Logique métier : configuration globale + référentiels Clients/Partenaires.

Ne connaît pas HTTP. Les fonctions « flushent » sans committer : l'appelant
(le router) valide (db.commit()) ou annule (db.rollback()).
"""
import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Client, Configuration, Partenaire

# Clés de configuration connues
CLE_SEUIL_ALERTE = "seuil_alerte_jours"
SEUIL_ALERTE_DEFAUT = 45


class DejaExistant(Exception):
    """Un enregistrement avec ce nom existe déjà dans le référentiel."""


class Introuvable(Exception):
    """Aucun enregistrement pour cet id."""


class ReferenceExistante(Exception):
    """Suppression refusée : l'élément est encore référencé (par une mission)."""


# ------------------------------------------------------------------ #
# Configuration globale (clé/valeur)                                  #
# ------------------------------------------------------------------ #

def _lire_valeur(db: Session, cle: str) -> str | None:
    config = db.get(Configuration, cle)
    return config.valeur if config is not None else None


def _definir_valeur(db: Session, cle: str, valeur: str) -> None:
    config = db.get(Configuration, cle)
    if config is None:
        db.add(Configuration(cle=cle, valeur=valeur))
    else:
        config.valeur = valeur
    db.flush()


def get_seuil_alerte(db: Session) -> int:
    """Seuil d'alerte « suivi en retard » (jours). Valeur par défaut si non défini."""
    brut = _lire_valeur(db, CLE_SEUIL_ALERTE)
    if brut is None:
        return SEUIL_ALERTE_DEFAUT
    try:
        return int(brut)
    except ValueError:
        return SEUIL_ALERTE_DEFAUT


def definir_seuil_alerte(db: Session, valeur: int) -> None:
    _definir_valeur(db, CLE_SEUIL_ALERTE, str(valeur))


# ------------------------------------------------------------------ #
# Référentiels — Clients                                             #
# ------------------------------------------------------------------ #

def lister_clients(db: Session) -> list[Client]:
    return list(db.scalars(select(Client).order_by(Client.nom)).all())


def creer_client(db: Session, nom: str) -> Client:
    if db.scalar(select(Client).where(Client.nom == nom)) is not None:
        raise DejaExistant()
    client = Client(nom=nom)
    db.add(client)
    db.flush()
    return client


def supprimer_client(db: Session, client_id: uuid.UUID) -> None:
    client = db.get(Client, client_id)
    if client is None:
        raise Introuvable()
    db.delete(client)
    try:
        db.flush()
    except IntegrityError as e:
        raise ReferenceExistante() from e


# ------------------------------------------------------------------ #
# Référentiels — Partenaires                                         #
# ------------------------------------------------------------------ #

def lister_partenaires(db: Session) -> list[Partenaire]:
    return list(db.scalars(select(Partenaire).order_by(Partenaire.nom)).all())


def creer_partenaire(db: Session, nom: str) -> Partenaire:
    if db.scalar(select(Partenaire).where(Partenaire.nom == nom)) is not None:
        raise DejaExistant()
    partenaire = Partenaire(nom=nom)
    db.add(partenaire)
    db.flush()
    return partenaire


def supprimer_partenaire(db: Session, partenaire_id: uuid.UUID) -> None:
    partenaire = db.get(Partenaire, partenaire_id)
    if partenaire is None:
        raise Introuvable()
    db.delete(partenaire)
    try:
        db.flush()
    except IntegrityError as e:
        raise ReferenceExistante() from e
