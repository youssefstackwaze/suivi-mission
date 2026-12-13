"""Tableau de bord global (accessible à toute personne connectée, filtré par rôle)."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies import get_current_user
from app.schemas.dashboard import DashboardData
from app.schemas.utilisateur import UtilisateurConnecte
from app.services import dashboard_service

router = APIRouter(tags=["Dashboard"])


@router.get("/dashboard", response_model=DashboardData)
def dashboard(
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(get_current_user),
):
    return dashboard_service.construire_dashboard(db, user)
