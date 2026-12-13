from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Base de données
    database_url: str

    # Clerk
    clerk_issuer: str                      # Frontend API URL
    clerk_jwks_url: str                    # Frontend API URL + /.well-known/jwks.json
    clerk_authorized_parties: list[str] = ["http://localhost:3000"]  # adresse(s) du front-end
    clerk_secret_key: str = ""             # servira pour les invitations

    # E-mail — expéditeur commun (doit être un expéditeur vérifié côté SendGrid)
    email_from: str = ""                    # ex. "no-reply@stackwaze.fr"
    email_from_name: str = "Stackwaze"

    # SendGrid (prioritaire si la clé est fournie) — API Web v3
    sendgrid_api_key: str = ""

    # SMTP — repli si pas de SendGrid. Ignoré si smtp_host/smtp_from vides.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""                     # ex. "Stackwaze <no-reply@stackwaze.fr>"
    smtp_ssl: bool = False                  # True = SSL implicite (port 465)
    smtp_tls: bool = True                   # True = STARTTLS (port 587)

    # URL du front-end, pour le lien « mot de passe oublié » des e-mails de bienvenue
    app_url: str = "http://localhost:3000"


settings = Settings()
