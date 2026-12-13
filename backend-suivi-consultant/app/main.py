from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import app.models  # noqa: F401  (enregistre toutes les tables sur Base.metadata)
from app.core.config import settings
from app.db.base import Base
from app.db.session import engine
from app.routers import (
    administration,
    dashboard,
    dossier,
    health,
    missions,
    notifications,
    utilisateurs,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Crée les tables manquantes au démarrage (idempotent : ne touche pas aux
    # tables existantes). Pratique pour une base neuve en conteneur.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Suivi de missions", lifespan=lifespan)

# Autorise le front-end (autre adresse) à appeler l'API depuis le navigateur
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.clerk_authorized_parties,
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Disposition"],  # pour lire le nom de fichier à l'export
)

app.include_router(health.router)
app.include_router(utilisateurs.router)
app.include_router(administration.router)
app.include_router(dashboard.router)
app.include_router(missions.router)
app.include_router(dossier.router)
app.include_router(notifications.router)
