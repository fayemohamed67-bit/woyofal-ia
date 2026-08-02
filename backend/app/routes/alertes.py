from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from app.database import get_db
from app.models.models import Alerte, Utilisateur
from app.core.security import get_current_user

router = APIRouter()

class AlerteCreate(BaseModel):
    type: str
    message: str
    priorite: Optional[str] = "normale"
    id_mesure: Optional[int] = None

@router.get("/")
def get_alertes(
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    alertes = db.query(Alerte).filter(
        Alerte.id_utilisateur == current_user.id
    ).order_by(Alerte.date_declenchement.desc()).all()
    return alertes

@router.post("/", status_code=201)
def create_alerte(
    alerte: AlerteCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    new_alerte = Alerte(
        type=alerte.type,
        message=alerte.message,
        priorite=alerte.priorite,
        id_utilisateur=current_user.id
    )
    db.add(new_alerte)
    db.commit()
    db.refresh(new_alerte)
    return {"message": "Alerte créée", "id": new_alerte.id}

@router.put("/{alerte_id}/acquitter")
def acquitter_alerte(
    alerte_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    alerte = db.query(Alerte).filter(
        Alerte.id == alerte_id,
        Alerte.id_utilisateur == current_user.id
    ).first()
    if not alerte:
        raise HTTPException(status_code=404, detail="Alerte non trouvée")
    
    alerte.statut = "acquittée"
    db.commit()
    return {"message": "Alerte acquittée"}

@router.delete("/{alerte_id}")
def delete_alerte(
    alerte_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    alerte = db.query(Alerte).filter(
        Alerte.id == alerte_id,
        Alerte.id_utilisateur == current_user.id
    ).first()
    if not alerte:
        raise HTTPException(status_code=404, detail="Alerte non trouvée")
    
    db.delete(alerte)
    db.commit()
    return {"message": "Alerte supprimée"} 
