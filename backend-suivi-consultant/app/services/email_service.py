"""Envoi d'e-mails. Priorité à SendGrid (API Web v3), repli SMTP. Ni base ni FastAPI."""
import json
import smtplib
import ssl
import urllib.error
import urllib.request
from email.message import EmailMessage

from app.core.config import settings

SENDGRID_URL = "https://api.sendgrid.com/v3/mail/send"


class EmailNonConfigure(Exception):
    """Ni SendGrid ni SMTP configuré : envoi ignoré."""


class EnvoiEmailEchoue(Exception):
    """L'envoi de l'e-mail a échoué (API SendGrid, connexion SMTP, etc.)."""


def _sendgrid_pret() -> bool:
    return bool(settings.sendgrid_api_key and settings.email_from)


def _smtp_pret() -> bool:
    return bool(settings.smtp_host and settings.smtp_from)


def email_configure() -> bool:
    return _sendgrid_pret() or _smtp_pret()


# ------------------------------------------------------------------ #
# Envoi — SendGrid                                                    #
# ------------------------------------------------------------------ #

def _envoyer_sendgrid(subject: str, destinataire: str, texte: str, html: str) -> None:
    payload = {
        "personalizations": [{"to": [{"email": destinataire}]}],
        "from": {"email": settings.email_from, "name": settings.email_from_name or "Stackwaze"},
        "subject": subject,
        # SendGrid exige text/plain AVANT text/html
        "content": [
            {"type": "text/plain", "value": texte},
            {"type": "text/html", "value": html},
        ],
    }
    req = urllib.request.Request(
        SENDGRID_URL,
        method="POST",
        headers={
            "Authorization": f"Bearer {settings.sendgrid_api_key}",
            "Content-Type": "application/json",
        },
        data=json.dumps(payload).encode(),
    )
    try:
        with urllib.request.urlopen(req, timeout=20):
            return  # 202 Accepted
    except urllib.error.HTTPError as e:
        try:
            detail = e.read().decode("utf-8", "replace")
        except Exception:
            detail = str(e)
        raise EnvoiEmailEchoue(f"SendGrid {e.code} : {detail}") from e
    except urllib.error.URLError as e:
        raise EnvoiEmailEchoue(f"SendGrid injoignable : {e.reason}") from e


# ------------------------------------------------------------------ #
# Envoi — SMTP (repli)                                                #
# ------------------------------------------------------------------ #

def _envoyer_smtp(subject: str, destinataire: str, texte: str, html: str) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from
    msg["To"] = destinataire
    msg.set_content(texte)
    msg.add_alternative(html, subtype="html")
    try:
        if settings.smtp_ssl:
            with smtplib.SMTP_SSL(
                settings.smtp_host, settings.smtp_port, timeout=20,
                context=ssl.create_default_context(),
            ) as s:
                if settings.smtp_user:
                    s.login(settings.smtp_user, settings.smtp_password)
                s.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as s:
                if settings.smtp_tls:
                    s.starttls(context=ssl.create_default_context())
                if settings.smtp_user:
                    s.login(settings.smtp_user, settings.smtp_password)
                s.send_message(msg)
    except Exception as e:  # noqa: BLE001
        raise EnvoiEmailEchoue(str(e)) from e


def _envoyer(subject: str, destinataire: str, texte: str, html: str) -> None:
    if _sendgrid_pret():
        _envoyer_sendgrid(subject, destinataire, texte, html)
    elif _smtp_pret():
        _envoyer_smtp(subject, destinataire, texte, html)
    else:
        raise EmailNonConfigure()


# ------------------------------------------------------------------ #
# E-mail de bienvenue                                                 #
# ------------------------------------------------------------------ #

def envoyer_bienvenue(destinataire: str, prenom: str, role_label: str) -> None:
    """Salutation + invitation à définir le mot de passe via « mot de passe oublié »."""
    if not email_configure():
        raise EmailNonConfigure()

    lien = f"{settings.app_url.rstrip('/')}/mot-de-passe-oublie"
    subject = "Bienvenue sur Stackwaze — Suivi de missions"

    texte = (
        f"Bonjour {prenom},\n\n"
        f"Votre compte {role_label} vient d'être créé sur Stackwaze — Suivi de missions.\n\n"
        "Pour accéder à l'application, vous devez d'abord définir votre mot de passe :\n"
        f"  1. Rendez-vous sur {lien}\n"
        f"  2. Saisissez votre adresse e-mail ({destinataire})\n"
        "  3. Entrez le code reçu par e-mail, puis choisissez votre mot de passe.\n\n"
        "À très bientôt,\n"
        "L'équipe Stackwaze\n"
    )

    html = f"""\
<!doctype html>
<html lang="fr"><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0">
    <tr><td align="center">
      <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08)">
        <tr><td style="background:linear-gradient(180deg,#7c3aed,#8b5cf6);padding:28px;text-align:center;color:#fff">
          <div style="font-size:22px;font-weight:700">Stackwaze</div>
          <div style="font-size:13px;opacity:.9">Suivi de missions</div>
        </td></tr>
        <tr><td style="padding:28px">
          <p style="margin:0 0 12px">Bonjour <strong>{prenom}</strong>,</p>
          <p style="margin:0 0 12px">Votre compte <strong>{role_label}</strong> vient d'être créé.</p>
          <p style="margin:0 0 16px">Pour accéder à l'application, définissez d'abord votre mot de passe :</p>
          <p style="text-align:center;margin:0 0 20px">
            <a href="{lien}" style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">Définir mon mot de passe</a>
          </p>
          <p style="margin:0;font-size:13px;color:#6b7280">Utilisez l'adresse <strong>{destinataire}</strong>, puis le code reçu par e-mail.</p>
        </td></tr>
      </table>
      <p style="font-size:12px;color:#9ca3af;margin:16px 0 0">L'équipe Stackwaze</p>
    </td></tr>
  </table>
</body></html>
"""
    _envoyer(subject, destinataire, texte, html)
