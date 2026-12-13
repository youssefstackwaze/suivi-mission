"""Administration & Référentiels (réservé au super admin).

- Configuration globale : seuil d'alerte « suivi en retard » (jours).
- Référentiels : clients et partenaires (liste, ajout, suppression).
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies import require_roles
from app.models import Role
from app.schemas.administration import (
    ConfigurationLue,
    ConfigurationMaj,
    CreerReferentiel,
    ReferentielResume,
)
from app.schemas.utilisateur import UtilisateurConnecte
from app.services import administration_service

router = APIRouter(tags=["Administration"])


# ------------------------------------------------------------------ #
# Configuration globale                                              #
# ------------------------------------------------------------------ #

@router.get("/administration/configuration", response_model=ConfigurationLue)
def lire_configuration(
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    return ConfigurationLue(seuil_alerte_jours=administration_service.get_seuil_alerte(db))


@router.put("/administration/configuration", response_model=ConfigurationLue)
def maj_configuration(
    payload: ConfigurationMaj,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    administration_service.definir_seuil_alerte(db, payload.seuil_alerte_jours)
    db.commit()
    return ConfigurationLue(seuil_alerte_jours=payload.seuil_alerte_jours)


# ------------------------------------------------------------------ #
# Référentiel — Clients                                              #
# ------------------------------------------------------------------ #

@router.get("/clients", response_model=list[ReferentielResume])
def lister_clients(
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer)
    ),
):
    return [
        ReferentielResume(id=c.id, nom=c.nom)
        for c in administration_service.lister_clients(db)
    ]


@router.post("/clients", response_model=ReferentielResume, status_code=status.HTTP_201_CREATED)
def creer_client(
    payload: CreerReferentiel,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    try:
        client = administration_service.creer_client(db, payload.nom.strip())
    except administration_service.DejaExistant:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ce client est déjà référencé.")
    db.commit()
    return ReferentielResume(id=client.id, nom=client.nom)


@router.delete("/clients/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_client(
    client_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    try:
        administration_service.supprimer_client(db, client_id)
    except administration_service.Introuvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Client introuvable.")
    except administration_service.ReferenceExistante:
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Ce client est utilisé par une ou plusieurs missions : suppression impossible.",
        )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------------ #
# Référentiel — Partenaires                                          #
# ------------------------------------------------------------------ #

@router.get("/partenaires", response_model=list[ReferentielResume])
def lister_partenaires(
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(
        require_roles(Role.super_admin, Role.business_engineer)
    ),
):
    return [
        ReferentielResume(id=p.id, nom=p.nom)
        for p in administration_service.lister_partenaires(db)
    ]


@router.post("/partenaires", response_model=ReferentielResume, status_code=status.HTTP_201_CREATED)
def creer_partenaire(
    payload: CreerReferentiel,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    try:
        partenaire = administration_service.creer_partenaire(db, payload.nom.strip())
    except administration_service.DejaExistant:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ce partenaire est déjà référencé.")
    db.commit()
    return ReferentielResume(id=partenaire.id, nom=partenaire.nom)


@router.delete("/partenaires/{partenaire_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_partenaire(
    partenaire_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: UtilisateurConnecte = Depends(require_roles(Role.super_admin)),
):
    try:
        administration_service.supprimer_partenaire(db, partenaire_id)
    except administration_service.Introuvable:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Partenaire introuvable.")
    except administration_service.ReferenceExistante:
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Ce partenaire est utilisé par une ou plusieurs missions : suppression impossible.",
        )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
