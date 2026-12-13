"""Affiche UNIQUEMENT un jeton de session Clerk (JWT) à durée de vie LONGUE, pour tester
les routes protégées (ex. /moi) sans être gêné par l'expiration de 60 s.

Usage (depuis la racine du projet) :
    python3 get_clerk_token.py           # affiche le jeton
    TOKEN=$(python3 get_clerk_token.py)  # le capture dans une variable

Principe : les jetons de session Clerk expirent en 60 s. Pour en obtenir un plus long,
on crée (une seule fois) un « JWT template » avec une durée custom, puis on génère le
jeton à partir de ce template. Les messages/erreurs vont sur stderr ; seul le jeton
est écrit sur stdout.
"""
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request

# --- réglages ---
TEMPLATE_NAME = "backend-test"
LIFETIME_SECONDS = 3600  # durée de vie du jeton (1 h). Augmente si besoin (ex. 86400 = 24 h).

# --- charger le .env ---
env = {}
for ln in pathlib.Path(".env").read_text().splitlines():
    m = re.match(r"\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)", ln)
    if m:
        env.setdefault(m.group(1), m.group(2).strip().strip('"').strip("'"))

SECRET = env.get("CLERK_SECRET_KEY", "")
if not SECRET:
    sys.exit("❌ CLERK_SECRET_KEY absente du .env")

USER_ID = "user_3MEvN7Cq7n8VcpZivyK5Bg6wQku"  # identifiant Clerk (table Auth)
API = "https://api.clerk.com"


def log(*a):
    print(*a, file=sys.stderr)


def call(method: str, path: str, payload: dict | None = None):
    data = None
    if method == "POST":
        data = json.dumps(payload).encode() if payload is not None else b""
    req = urllib.request.Request(
        API + path,
        method=method,
        headers={
            "Authorization": f"Bearer {SECRET}",
            "Content-Type": "application/json",
            "User-Agent": "clerk-sdk-python/testing",
        },
        data=data,
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8", "replace"))
        except Exception:
            return e.code, e.read().decode("utf-8", "replace")


# 1. session active ? sinon on en crée une
status, body = call("GET", f"/v1/sessions?user_id={USER_ID}&status=active")
if status != 200:
    sys.exit(f"❌ Échec API Clerk (sessions) : {body}")
sessions = body.get("data", body) if isinstance(body, dict) else body
if sessions:
    sid = sessions[0]["id"]
    log(f"[session] active : {sid}")
else:
    status, body = call("POST", "/v1/sessions", {"user_id": USER_ID})
    if status not in (200, 201) or not isinstance(body, dict) or "id" not in body:
        sys.exit(f"⚠️ Création de session refusée par Clerk : {body}")
    sid = body["id"]
    log(f"[session] créée : {sid}")

# 2. s'assurer qu'un JWT template à durée longue existe (créé une seule fois)
status, body = call("GET", "/v1/jwt_templates")
templates = (body.get("data", body) if isinstance(body, dict) else body) if status == 200 else []
existing = next((t for t in templates if t.get("name") == TEMPLATE_NAME), None)
if existing:
    log(f"[template] réutilisé : {TEMPLATE_NAME} (lifetime={existing.get('lifetime')}s)")
else:
    status, body = call("POST", "/v1/jwt_templates", {
        "name": TEMPLATE_NAME,
        "claims": {},
        "lifetime": LIFETIME_SECONDS,
        "allowed_clock_skew": 5,
    })
    if status not in (200, 201) or not isinstance(body, dict) or "id" not in body:
        sys.exit(f"❌ Création du template refusée : {body}")
    log(f"[template] créé : {TEMPLATE_NAME} (lifetime={LIFETIME_SECONDS}s)")

# 3. générer le jeton à partir du template
status, body = call("POST", f"/v1/sessions/{sid}/tokens/{TEMPLATE_NAME}")
if status != 200 or not isinstance(body, dict) or "jwt" not in body:
    sys.exit(f"❌ Jeton non généré : {body}")

# 4. n'afficher QUE le jeton (sur stdout)
print(body["jwt"])
