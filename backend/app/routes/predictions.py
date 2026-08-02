 
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import Utilisateur
from app.core.security import get_current_user
from app.services.ia_service import ia_service

router = APIRouter()

@router.get("/predict/{appareil_id}")
def predict(
    appareil_id: int,
    days: int = Query(default=7, ge=1, le=30),
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    return ia_service.predict_consumption(db, appareil_id, days)

@router.get("/anomalies/{appareil_id}")
def check_anomaly(
    appareil_id: int,
    value: float = Query(..., description="Valeur kWh à analyser"),
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    return ia_service.detect_anomaly(db, appareil_id, value)

@router.get("/recommendations/{appareil_id}")
def get_recommendations(
    appareil_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    return ia_service.get_recommendations(db, appareil_id)