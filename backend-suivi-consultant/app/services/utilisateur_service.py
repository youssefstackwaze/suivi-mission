"""Logique métier liée aux utilisateurs. Ne connaît pas HTTP."""
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Auth, Consultant, Role, Utilisateur
from app.schemas.utilisateur import UtilisateurConnecte


class CompteInaccessible(Exception):
    """Aucun compte pour cet identifiant Clerk, ou compte désactivé."""


class CompteIntrouvable(Exception):
    """Aucun compte pour cet id Utilisateur."""


class ConsultantsAssignes(Exception):
    """Suppression refusée : des consultants sont assignés à cet ingénieur d'affaires."""


def trouver_par_clerk_id(db: Session, clerk_user_id: str) -> UtilisateurConnecte:
    auth = db.scalar(select(Auth).where(Auth.clerk_user_id == clerk_user_id))
    print(auth)
    if auth is None or not auth.utilisateur.actif:
        raise CompteInaccessible()

    u = auth.utilisateur
    return UtilisateurConnecte(id=u.id, prenom=u.prenom, nom=u.nom, email=auth.email, role=auth.role)


def email_existe(db: Session, email: str) -> bool:
    """Vrai si un compte utilise déjà cet e-mail."""
    return db.scalar(select(Auth).where(Auth.email == email)) is not None


def lister_business_engineers(db: Session) -> list[Auth]:
    """Tous les ingénieurs d'affaires (pour la liste déroulante des consultants)."""
    return list(db.scalars(select(Auth).where(Auth.role == Role.business_engineer)).all())


def ingenieur_existe(db: Session, ingenieur_id) -> bool:
    """Vrai si cet id Utilisateur correspond bien à un ingénieur d'affaires."""
    return (
        db.scalar(
            select(Auth).where(
                Auth.utilisateur_id == ingenieur_id,
                Auth.role == Role.business_engineer,
            )
        )
        is not None
    )


def preparer_business_engineer(
    db: Session, prenom: str, nom: str, email: str, clerk_user_id: str
) -> Auth:
    """Crée un ingénieur d'affaires en base (Utilisateur + Auth role=business_engineer).

    L'utilisateur Clerk a déjà été créé par l'appelant : on reçoit son clerk_user_id
    et on le stocke. Les lignes sont « flushées » mais PAS committées : l'appelant
    valide (db.commit()) ou annule (db.rollback()).
    """
    utilisateur = Utilisateur(prenom=prenom, nom=nom, actif=True)
    utilisateur.auth = Auth(
        email=email, role=Role.business_engineer, clerk_user_id=clerk_user_id
    )
    db.add(utilisateur)
    db.flush()  # attribue les IDs sans valider la transaction
    return utilisateur.auth


def trouver_auth(db: Session, utilisateur_id: uuid.UUID) -> Auth | None:
    """Retrouve le compte Auth à partir de l'id Utilisateur (clé des lignes côté front)."""
    return db.scalar(select(Auth).where(Auth.utilisateur_id == utilisateur_id))


def modifier(
    db: Session,
    utilisateur_id: uuid.UUID,
    prenom: str | None,
    nom: str | None,
    email: str | None,
    ingenieur_id: uuid.UUID | None,
) -> Auth:
    """Met à jour les champs fournis (prénom/nom/e-mail, + IA pour un consultant).

    Flush sans commit : l'appelant valide après la synchro Clerk.
    """
    auth = trouver_auth(db, utilisateur_id)
    if auth is None:
        raise CompteIntrouvable()
    u = auth.utilisateur
    if prenom is not None:
        u.prenom = prenom
    if nom is not None:
        u.nom = nom
    if email is not None:
        auth.email = email
    if ingenieur_id is not None:
        consultant = db.scalar(
            select(Consultant).where(Consultant.utilisateur_id == utilisateur_id)
        )
        if consultant is not None:
            consultant.ingenieur_id = ingenieur_id
    db.flush()
    return auth


def definir_actif(db: Session, utilisateur_id: uuid.UUID, actif: bool) -> Auth:
    """Active (débloque) ou désactive (bloque) un compte. Flush sans commit."""
    auth = trouver_auth(db, utilisateur_id)
    if auth is None:
        raise CompteIntrouvable()
    auth.utilisateur.actif = actif
    db.flush()
    return auth


def supprimer(db: Session, utilisateur_id: uuid.UUID) -> str | None:
    """Supprime le compte (Consultant éventuel + Auth + Utilisateur). Flush sans commit.

    Renvoie le clerk_user_id (pour nettoyage côté Clerk), ou None s'il n'y en a pas.
    Refuse de supprimer un IA auquel des consultants sont encore assignés.
    """
    auth = trouver_auth(db, utilisateur_id)
    if auth is None:
        raise CompteIntrouvable()

    if auth.role == Role.business_engineer:
        assignes = db.scalars(
            select(Consultant).where(Consultant.ingenieur_id == utilisateur_id)
        ).all()
        if assignes:
            raise ConsultantsAssignes()

    clerk_user_id = auth.clerk_user_id
    u = auth.utilisateur
    consultant = db.scalar(
        select(Consultant).where(Consultant.utilisateur_id == utilisateur_id)
    )
    if consultant is not None:
        db.delete(consultant)
    db.delete(auth)
    db.delete(u)
    db.flush()
    return clerk_user_id
