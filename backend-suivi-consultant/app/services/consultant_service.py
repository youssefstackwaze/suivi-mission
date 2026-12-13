"""Logique métier liée aux consultants. Ne connaît pas HTTP."""
import re
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Auth, Consultant, Role, Utilisateur


def lister_consultants(db: Session, ingenieur_id=None) -> list[Consultant]:
    """Consultants non archivés. Si `ingenieur_id` est fourni, on ne renvoie que
    les consultants rattachés à cet ingénieur d'affaires (vue IA)."""
    requete = select(Consultant).where(Consultant.archive.is_(False))
    if ingenieur_id is not None:
        requete = requete.where(Consultant.ingenieur_id == ingenieur_id)
    return list(db.scalars(requete).all())


def trigramme_depuis_nom(prenom: str, nom: str) -> str:
    """Trigramme automatique à partir du prénom et du nom.

    - Prénom simple : 2 premières lettres du prénom + 1ʳᵉ lettre du nom.
      Ex. Julie Martin → « JUM ».
    - Prénom composé (deux prénoms séparés par un espace ou un tiret) :
      1ʳᵉ lettre de chaque prénom + 1ʳᵉ lettre du nom.
      Ex. Jean-Pierre Martin → « JPM ».

    Limité à 4 caractères (colonne trigram).
    """
    prenoms = [p for p in re.split(r"[\s\-]+", prenom.strip()) if p]
    if len(prenoms) >= 2:
        base = prenoms[0][:1] + prenoms[1][:1]
    elif prenoms:
        base = prenoms[0][:2]
    else:
        base = ""
    base += nom.strip()[:1]
    return base.upper()[:4]


def preparer_consultant(
    db: Session,
    prenom: str,
    nom: str,
    email: str,
    clerk_user_id: str,
    ingenieur_id: uuid.UUID,
    trigramme: str,
) -> Consultant:
    """Crée en base : Utilisateur + Auth(role=consultant) + Consultant (lié à l'IA).

    L'utilisateur Clerk a déjà été créé par l'appelant (on reçoit son clerk_user_id).
    Les lignes sont « flushées » mais PAS committées : l'appelant valide ou annule.
    """
    utilisateur = Utilisateur(prenom=prenom, nom=nom, actif=True)
    utilisateur.auth = Auth(
        email=email, role=Role.consultant, clerk_user_id=clerk_user_id
    )
    db.add(utilisateur)
    db.flush()  # attribue l'id de l'utilisateur

    consultant = Consultant(
        utilisateur_id=utilisateur.id,
        ingenieur_id=ingenieur_id,
        trigramme=trigramme,
    )
    db.add(consultant)
    db.flush()
    return consultant
