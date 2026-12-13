"""Appels à l'API Backend de Clerk (clé secrète). Ne connaît ni la base ni FastAPI."""
import json
import secrets
import urllib.error
import urllib.request

from app.core.config import settings

API = "https://api.clerk.com"


class ClerkErreur(Exception):
    """Un appel à l'API Clerk a échoué (clé manquante, e-mail déjà pris, etc.)."""


def _message_erreur(body: object, defaut: str) -> str:
    if isinstance(body, dict):
        erreurs = body.get("errors")
        if isinstance(erreurs, list) and erreurs:
            premiere = erreurs[0]
            if isinstance(premiere, dict):
                return premiere.get("long_message") or premiere.get("message") or defaut
    return defaut


def _appeler(method: str, path: str, payload: dict | None = None) -> dict | None:
    if not settings.clerk_secret_key:
        raise ClerkErreur("CLERK_SECRET_KEY absente de la configuration.")

    req = urllib.request.Request(
        f"{API}{path}",
        method=method,
        headers={
            "Authorization": f"Bearer {settings.clerk_secret_key}",
            "Content-Type": "application/json",
            "User-Agent": "suivi-consultant-backend",
        },
        data=json.dumps(payload).encode() if payload is not None else None,
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            corps = r.read().decode("utf-8", "replace")
            return json.loads(corps) if corps else None
    except urllib.error.HTTPError as e:
        try:
            body = json.loads(e.read().decode("utf-8", "replace"))
        except Exception:
            body = None
        raise ClerkErreur(_message_erreur(body, f"Clerk a renvoyé le statut {e.code}.")) from e
    except urllib.error.URLError as e:
        raise ClerkErreur(f"Clerk injoignable : {e.reason}") from e


def creer_utilisateur(email: str, prenom: str, nom: str) -> str:
    """Crée l'utilisateur dans Clerk et renvoie son identifiant (clerk_user_id).

    L'instance n'autorisant que le mot de passe comme facteur d'auth, on fournit un
    mot de passe temporaire aléatoire (+ skip_password_checks pour éviter les règles
    de robustesse). La personne le réinitialisera via « mot de passe oublié ».
    """
    mot_de_passe = f"{secrets.token_urlsafe(24)}Aa1!"
    body = _appeler(
        "POST",
        "/v1/users",
        {
            "email_address": [email],
            "first_name": prenom,
            "last_name": nom,
            "password": mot_de_passe,
            "skip_password_checks": True,
        },
    )
    if not isinstance(body, dict) or not body.get("id"):
        raise ClerkErreur("Réponse Clerk inattendue (identifiant manquant).")
    return body["id"]


def supprimer_utilisateur(clerk_user_id: str) -> None:
    """Supprime un utilisateur Clerk (rollback si l'enregistrement en base échoue)."""
    _appeler("DELETE", f"/v1/users/{clerk_user_id}")


def modifier_utilisateur(clerk_user_id: str, prenom: str, nom: str) -> None:
    """Met à jour le prénom/nom de l'utilisateur dans Clerk."""
    _appeler(
        "PATCH",
        f"/v1/users/{clerk_user_id}",
        {"first_name": prenom, "last_name": nom},
    )


def modifier_email_utilisateur(clerk_user_id: str, nouvel_email: str) -> None:
    """Change l'e-mail principal de l'utilisateur dans Clerk.

    Clerk gère l'e-mail comme une ressource distincte : on crée le nouvel e-mail
    (marqué vérifié + principal, ce que l'API Backend autorise à l'administrateur),
    puis on supprime les anciens pour n'en garder qu'un.
    """
    user = _appeler("GET", f"/v1/users/{clerk_user_id}")
    anciens = user.get("email_addresses", []) if isinstance(user, dict) else []
    primaire_id = user.get("primary_email_address_id") if isinstance(user, dict) else None

    # Déjà l'e-mail principal ? Rien à faire.
    for e in anciens:
        if (
            isinstance(e, dict)
            and (e.get("email_address") or "").lower() == nouvel_email.lower()
            and e.get("id") == primaire_id
        ):
            return

    cree = _appeler(
        "POST",
        "/v1/email_addresses",
        {
            "user_id": clerk_user_id,
            "email_address": nouvel_email,
            "verified": True,
            "primary": True,
        },
    )
    nouvel_id = cree.get("id") if isinstance(cree, dict) else None

    # Supprime les anciens e-mails (on ne conserve que le nouveau principal).
    for e in anciens:
        eid = e.get("id") if isinstance(e, dict) else None
        if eid and eid != nouvel_id:
            try:
                _appeler("DELETE", f"/v1/email_addresses/{eid}")
            except ClerkErreur:
                pass


def bannir_utilisateur(clerk_user_id: str) -> None:
    """Bannit l'utilisateur dans Clerk (il ne peut plus se connecter)."""
    _appeler("POST", f"/v1/users/{clerk_user_id}/ban")


def debannir_utilisateur(clerk_user_id: str) -> None:
    """Lève le bannissement de l'utilisateur dans Clerk."""
    _appeler("POST", f"/v1/users/{clerk_user_id}/unban")
