"""Dossier d'un consultant : fiches (missions), frise des mois, tâches. Pas de HTTP.

Les écritures « flushent » sans committer : le router valide ou annule.
"""
import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models import Consultant, FicheSuivi, Mission, MoisDeclare, SuiviMensuel, Tache
from app.schemas.dossier import (
    DossierConsultant,
    EnregistrerFicheSuivi,
    EnregistrerSuiviMensuel,
    FicheResume,
    FicheSuiviResume,
    MoisResume,
    TacheResume,
)


def construire_suivi_resume(mission: Mission) -> FicheSuiviResume:
    """Assemble la partie 2 (champs Mission + FicheSuivi) pour l'affichage."""
    fs = mission.fiche
    return FicheSuiviResume(
        responsable_client=mission.responsable_client or "",
        interlocuteur_partenaire=mission.interlocuteur_partenaire or "",
        rythme=mission.rythme or "",
        dernier_point=fs.dernier_point if fs else None,
        equipe=fs.equipe if fs else None,
    )


class ConsultantIntrouvable(Exception):
    """Aucun consultant pour cet id Utilisateur."""


class MissionIntrouvable(Exception):
    """Aucune mission pour cet id (ou pas celle de ce consultant)."""


class MoisVerrouille(Exception):
    """Le mois est verrouillé : saisie impossible."""


def _mois_suivant(annee: int, mois: int) -> tuple[int, int]:
    return (annee + 1, 1) if mois == 12 else (annee, mois + 1)


def _frise_mois(
    date_debut: date,
    aujourdhui: date,
    declares: dict[str, MoisDeclare],
    suivis: dict[str, SuiviMensuel],
) -> list[MoisResume]:
    """Tous les mois de la date de début jusqu'au mois courant, fusionnés avec
    les déclarations (tâches) et les évaluations mensuelles existantes."""
    lignes: list[MoisResume] = []
    y, m = date_debut.year, date_debut.month
    fin = (aujourdhui.year, aujourdhui.month)
    garde_fou = 0
    while (y, m) <= fin and garde_fou < 600:
        cle = f"{y:04d}-{m:02d}"
        md = declares.get(cle)
        sm = suivis.get(cle)
        lignes.append(
            MoisResume(
                id=md.id if md else None,
                mois=cle,
                declare=md is not None,
                verrouille=md.verrouille if md else False,
                taches=[TacheResume(id=t.id, libelle=t.libelle) for t in md.taches] if md else [],
                realisations=list(sm.realisations) if sm and sm.realisations else [],
                vigilance=list(sm.vigilance) if sm and sm.vigilance else [],
                retour=sm.retour if sm else "",
                perspectives=list(sm.perspectives) if sm and sm.perspectives else [],
                recommandation=sm.recommandation if sm else "",
            )
        )
        y, m = _mois_suivant(y, m)
        garde_fou += 1
    return lignes


def construire_dossier(db: Session, utilisateur_id: uuid.UUID) -> DossierConsultant:
    consultant = db.scalar(
        select(Consultant)
        .where(Consultant.utilisateur_id == utilisateur_id)
        .options(
            joinedload(Consultant.utilisateur),
            joinedload(Consultant.ingenieur),
            selectinload(Consultant.missions).joinedload(Mission.client),
            selectinload(Consultant.missions).joinedload(Mission.partenaire),
            selectinload(Consultant.missions).joinedload(Mission.fiche),
            selectinload(Consultant.missions).selectinload(Mission.suivis_mensuels),
            selectinload(Consultant.missions)
            .selectinload(Mission.mois)
            .selectinload(MoisDeclare.taches),
        )
    )
    if consultant is None:
        raise ConsultantIntrouvable()

    aujourdhui = date.today()
    fiches: list[FicheResume] = []
    for mission in sorted(consultant.missions, key=lambda m: m.date_debut):
        declares = {md.mois: md for md in mission.mois}
        suivis = {sm.mois: sm for sm in mission.suivis_mensuels}
        fiches.append(
            FicheResume(
                id=mission.id,
                client=mission.client.nom if mission.client else "",
                partenaire=mission.partenaire.nom if mission.partenaire else None,
                lieu=mission.lieu or "",
                date_debut=mission.date_debut,
                mois=_frise_mois(mission.date_debut, aujourdhui, declares, suivis),
                a_fiche_suivi=mission.fiche is not None,
                suivi=construire_suivi_resume(mission),
            )
        )

    u = consultant.utilisateur
    ing = consultant.ingenieur
    return DossierConsultant(
        id=u.id,
        nom=f"{u.prenom} {u.nom}",
        trigramme=consultant.trigramme,
        ia=f"{ing.prenom} {ing.nom}",
        ia_id=ing.id,
        fiches=fiches,
    )


# ------------------------------------------------------------------ #
# Écritures (Partie 1 : tâches du mois, verrouillage)                 #
# ------------------------------------------------------------------ #

def _mission_du_consultant(db: Session, mission_id: uuid.UUID) -> Mission:
    mission = db.get(Mission, mission_id)
    if mission is None:
        raise MissionIntrouvable()
    return mission


def _mois_declare(db: Session, mission_id: uuid.UUID, mois: str, creer: bool) -> MoisDeclare | None:
    md = db.scalar(
        select(MoisDeclare).where(
            MoisDeclare.mission_id == mission_id, MoisDeclare.mois == mois
        )
    )
    if md is None and creer:
        md = MoisDeclare(mission_id=mission_id, mois=mois, verrouille=False)
        db.add(md)
        db.flush()
    return md


def enregistrer_taches(
    db: Session, mission_id: uuid.UUID, mois: str, libelles: list[str]
) -> MoisDeclare:
    """Remplace la liste des tâches d'un mois (crée la déclaration si besoin)."""
    _mission_du_consultant(db, mission_id)
    md = _mois_declare(db, mission_id, mois, creer=True)
    assert md is not None
    if md.verrouille:
        raise MoisVerrouille()

    md.taches.clear()  # cascade delete-orphan : supprime les anciennes tâches
    for i, libelle in enumerate(libelles):
        texte = libelle.strip()
        if texte:
            md.taches.append(Tache(libelle=texte, ordre=i))
    db.flush()
    return md


def enregistrer_fiche_suivi(
    db: Session, mission_id: uuid.UUID, data: EnregistrerFicheSuivi
) -> Mission:
    """Enregistre la partie 2 : met à jour la Mission + crée/met à jour la FicheSuivi."""
    mission = _mission_du_consultant(db, mission_id)

    # Champs modifiables de la mission
    mission.lieu = data.lieu or ""
    mission.responsable_client = data.responsable_client or ""
    mission.interlocuteur_partenaire = data.interlocuteur_partenaire or ""
    mission.rythme = data.rythme or ""
    mission.date_debut = data.date_debut

    # Fiche de suivi (créée si absente) — section 1 globale uniquement
    fs = mission.fiche
    if fs is None:
        fs = FicheSuivi()
        mission.fiche = fs

    fs.dernier_point = data.dernier_point
    fs.equipe = data.equipe

    db.flush()
    return mission


def enregistrer_suivi_mensuel(
    db: Session, mission_id: uuid.UUID, mois: str, data: EnregistrerSuiviMensuel
) -> SuiviMensuel:
    """Partie 2 — section 2 : évaluation d'un mois (crée la ligne si absente)."""
    _mission_du_consultant(db, mission_id)
    sm = db.scalar(
        select(SuiviMensuel).where(
            SuiviMensuel.mission_id == mission_id, SuiviMensuel.mois == mois
        )
    )
    if sm is None:
        sm = SuiviMensuel(mission_id=mission_id, mois=mois)
        db.add(sm)

    sm.realisations = [r.strip() for r in data.realisations if r.strip()]
    sm.vigilance = [v.strip() for v in data.vigilance if v.strip()]
    sm.retour = data.retour or ""
    sm.perspectives = [p.strip() for p in data.perspectives if p.strip()]
    sm.recommandation = data.recommandation or ""

    db.flush()
    return sm


def definir_verrouillage(
    db: Session, mission_id: uuid.UUID, mois: str, verrouille: bool
) -> MoisDeclare:
    """Verrouille / déverrouille un mois (crée la déclaration si besoin)."""
    _mission_du_consultant(db, mission_id)
    md = _mois_declare(db, mission_id, mois, creer=True)
    assert md is not None
    md.verrouille = verrouille
    db.flush()
    return md
