"""Notifications de suivi (point de suivi en retard), filtrées par rôle."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies import get_current_user
from app.schemas.notification import Notification
from app.schemas.utilisateur import UtilisateurConnecte
from app.services import notification_service

router = APIRouter(tags=["Notifications"])


@router.get("/notifications", response_model=list[Notification])
def lister_notifications(
    db: Session = Depends(get_db),
    user: UtilisateurConnecte = Depends(get_current_user),
):
    return notification_service.lister_notifications(db, user)
