"""Export d'une fiche de mission aux formats Word (.docx) et PDF. Pas de HTTP."""
import io
import re
import uuid
from xml.sax.saxutils import escape

from docx import Document
from docx.shared import RGBColor
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    ListFlowable,
    ListItem,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models import Consultant, Mission, MoisDeclare

VIOLET = RGBColor(0x7C, 0x3A, 0xED)
VIOLET_HEX = colors.HexColor("#7C3AED")


class MissionIntrouvable(Exception):
    """Aucune mission pour cet id."""


def _slug(texte: str) -> str:
    texte = re.sub(r"[^A-Za-z0-9]+", "_", texte).strip("_")
    return texte or "fiche"


def _charger_mission(db: Session, mission_id: uuid.UUID) -> Mission:
    mission = db.scalar(
        select(Mission)
        .where(Mission.id == mission_id)
        .options(
            joinedload(Mission.consultant).joinedload(Consultant.utilisateur),
            joinedload(Mission.consultant).joinedload(Consultant.ingenieur),
            joinedload(Mission.client),
            joinedload(Mission.partenaire),
            joinedload(Mission.fiche),
            selectinload(Mission.suivis_mensuels),
            selectinload(Mission.mois).selectinload(MoisDeclare.taches),
        )
    )
    if mission is None:
        raise MissionIntrouvable()
    return mission


def _fmt_date(d) -> str:
    return d.isoformat() if d else "—"


def _infos_mission(mission: Mission) -> list[tuple[str, str]]:
    fs = mission.fiche
    client = mission.client.nom if mission.client else "—"
    partenaire = mission.partenaire.nom if mission.partenaire else "—"
    return [
        ("Client", client),
        ("Partenaire", partenaire),
        ("Lieu / Modalité", mission.lieu or "—"),
        ("Responsable côté client", mission.responsable_client or "—"),
        ("Interlocuteur partenaire", mission.interlocuteur_partenaire or "—"),
        ("Rythme / Télétravail", mission.rythme or "—"),
        ("Date de début", _fmt_date(mission.date_debut)),
        ("Dernier point de suivi interne", _fmt_date(fs.dernier_point) if fs else "—"),
        ("Taille de l'équipe", str(fs.equipe) if fs and fs.equipe is not None else "—"),
    ]


def generer_docx(db: Session, mission_id: uuid.UUID) -> tuple[bytes, str]:
    """Construit le document Word de la fiche et renvoie (contenu, nom_fichier)."""
    mission = _charger_mission(db, mission_id)
    consultant = mission.consultant
    u = consultant.utilisateur
    ing = consultant.ingenieur
    fs = mission.fiche
    client = mission.client.nom if mission.client else "—"
    partenaire = mission.partenaire.nom if mission.partenaire else "—"

    doc = Document()

    # Titre
    titre = doc.add_heading(f"Fiche de suivi — {u.prenom} {u.nom} ({consultant.trigramme})", level=0)
    for run in titre.runs:
        run.font.color.rgb = VIOLET
    sous = doc.add_paragraph()
    sous.add_run(f"Client : {client}  •  Partenaire : {partenaire}  •  IA référent : {ing.prenom} {ing.nom}").italic = True

    # 1. Informations de mission
    doc.add_heading("1. Informations de mission", level=1)
    infos = _infos_mission(mission)
    table = doc.add_table(rows=0, cols=2)
    table.style = "Light List Accent 1"
    for label, valeur in infos:
        ligne = table.add_row().cells
        ligne[0].text = label
        ligne[1].text = valeur
        for p in ligne[0].paragraphs:
            for r in p.runs:
                r.bold = True

    # 2. Partie 1 — Tâches réalisées par mois
    doc.add_heading("2. Tâches réalisées (par mois)", level=1)
    mois_tries = sorted(mission.mois, key=lambda m: m.mois)
    if not mois_tries:
        doc.add_paragraph("Aucune tâche saisie.")
    for md in mois_tries:
        etat = " (verrouillé)" if md.verrouille else ""
        doc.add_heading(f"{md.mois}{etat}", level=2)
        if md.taches:
            for t in md.taches:
                doc.add_paragraph(t.libelle, style="List Bullet")
        else:
            doc.add_paragraph("— Aucune tâche —")

    # 3. Partie 2 — État de la mission & recommandation (par mois)
    doc.add_heading("3. État de la mission & Recommandation Stackwaze (par mois)", level=1)

    def _liste(titre: str, valeurs: list[str]):
        doc.add_heading(titre, level=3)
        if valeurs:
            for v in valeurs:
                doc.add_paragraph(v, style="List Bullet")
        else:
            doc.add_paragraph("—")

    def _texte(titre: str, valeur: str):
        doc.add_heading(titre, level=3)
        doc.add_paragraph(valeur or "—")

    suivis_tries = sorted(mission.suivis_mensuels, key=lambda s: s.mois)
    if not suivis_tries:
        doc.add_paragraph("Aucune évaluation mensuelle renseignée.")
    for sm in suivis_tries:
        doc.add_heading(sm.mois, level=2)
        _liste("Réalisations marquantes", list(sm.realisations or []))
        _liste("Points de vigilance", list(sm.vigilance or []))
        _texte("Retour global (client & consultant)", sm.retour)
        _liste("Perspectives", list(sm.perspectives or []))
        _texte("Recommandation Stackwaze", sm.recommandation)

    buffer = io.BytesIO()
    doc.save(buffer)
    nom = f"mission_{_slug(consultant.trigramme)}_{_slug(client)}.docx"
    return buffer.getvalue(), nom


def generer_pdf(db: Session, mission_id: uuid.UUID) -> tuple[bytes, str]:
    """Construit le PDF de la fiche et renvoie (contenu, nom_fichier)."""
    mission = _charger_mission(db, mission_id)
    consultant = mission.consultant
    u = consultant.utilisateur
    ing = consultant.ingenieur
    fs = mission.fiche
    client = mission.client.nom if mission.client else "—"
    partenaire = mission.partenaire.nom if mission.partenaire else "—"

    base = getSampleStyleSheet()
    st_titre = ParagraphStyle("titre", parent=base["Title"], textColor=VIOLET_HEX, fontSize=18)
    st_sous = ParagraphStyle("sous", parent=base["Italic"], textColor=colors.HexColor("#6B7280"))
    st_h1 = ParagraphStyle("h1", parent=base["Heading1"], fontSize=13, spaceBefore=12)
    st_h2 = ParagraphStyle("h2", parent=base["Heading2"], fontSize=11, spaceBefore=8)
    st_txt = base["BodyText"]

    def p(texte: str, style) -> Paragraph:
        return Paragraph(escape(texte or "—"), style)

    def liste(valeurs: list[str]):
        if not valeurs:
            return p("—", st_txt)
        return ListFlowable(
            [ListItem(p(v, st_txt), leftIndent=12) for v in valeurs],
            bulletType="bullet",
            start="•",
        )

    story: list = [
        p(f"Fiche de suivi — {u.prenom} {u.nom} ({consultant.trigramme})", st_titre),
        p(
            f"Client : {client}  •  Partenaire : {partenaire}  •  "
            f"IA référent : {ing.prenom} {ing.nom}",
            st_sous,
        ),
        Spacer(1, 10),
    ]

    # 1. Informations de mission
    story.append(p("1. Informations de mission", st_h1))
    lignes = [[p(label, st_txt), p(valeur, st_txt)] for label, valeur in _infos_mission(mission)]
    tableau = Table(lignes, colWidths=[60 * mm, None])
    tableau.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F3F4F6")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(tableau)

    # 2. Tâches réalisées par mois
    story.append(p("2. Tâches réalisées (par mois)", st_h1))
    mois_tries = sorted(mission.mois, key=lambda m: m.mois)
    if not mois_tries:
        story.append(p("Aucune tâche saisie.", st_txt))
    for md in mois_tries:
        etat = " (verrouillé)" if md.verrouille else ""
        story.append(p(f"{md.mois}{etat}", st_h2))
        story.append(liste([t.libelle for t in md.taches]) if md.taches else p("— Aucune tâche —", st_txt))

    # 3. État de la mission & recommandation (par mois)
    story.append(p("3. État de la mission & Recommandation Stackwaze (par mois)", st_h1))
    suivis_tries = sorted(mission.suivis_mensuels, key=lambda s: s.mois)
    if not suivis_tries:
        story.append(p("Aucune évaluation mensuelle renseignée.", st_txt))
    for sm in suivis_tries:
        story.append(p(sm.mois, st_h2))
        story.append(p("Réalisations marquantes", st_txt))
        story.append(liste(list(sm.realisations or [])))
        story.append(p("Points de vigilance", st_txt))
        story.append(liste(list(sm.vigilance or [])))
        story.append(p("Retour global (client & consultant)", st_txt))
        story.append(p(sm.retour, st_txt))
        story.append(p("Perspectives", st_txt))
        story.append(liste(list(sm.perspectives or [])))
        story.append(p("Recommandation Stackwaze", st_txt))
        story.append(p(sm.recommandation, st_txt))

    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        title=f"Fiche de suivi — {u.prenom} {u.nom}",
    )
    document.build(story)
    nom = f"mission_{_slug(consultant.trigramme)}_{_slug(client)}.pdf"
    return buffer.getvalue(), nom
