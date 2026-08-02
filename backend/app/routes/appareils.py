from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from app.database import get_db
from app.models.models import Appareil, Utilisateur
from app.core.security import get_current_user

router = APIRouter()

class AppareilCreate(BaseModel):
    nom: str
    type: Optional[str] = None
    puissance_w: Optional[float] = None
    localisation: Optional[str] = None

class AppareilUpdate(BaseModel):
    nom: Optional[str] = None
    type: Optional[str] = None
    puissance_w: Optional[float] = None
    localisation: Optional[str] = None
    statut: Optional[str] = None

@router.post("/", status_code=201)
def create_appareil(
    appareil: AppareilCreate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    new_appareil = Appareil(
        nom=appareil.nom,
        type=appareil.type,
        puissance_w=appareil.puissance_w,
        localisation=appareil.localisation,
        id_utilisateur=current_user.id
    )
    db.add(new_appareil)
    db.commit()
    db.refresh(new_appareil)
    return {"message": "Appareil ajouté", "id": new_appareil.id}

@router.get("/")
def get_appareils(
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    appareils = db.query(Appareil).filter(
        Appareil.id_utilisateur == current_user.id
    ).all()
    return appareils

@router.get("/{appareil_id}")
def get_appareil(
    appareil_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    appareil = db.query(Appareil).filter(
        Appareil.id == appareil_id,
        Appareil.id_utilisateur == current_user.id
    ).first()
    if not appareil:
        raise HTTPException(status_code=404, detail="Appareil non trouvé")
    return appareil

@router.put("/{appareil_id}")
def update_appareil(
    appareil_id: int,
    data: AppareilUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    appareil = db.query(Appareil).filter(
        Appareil.id == appareil_id,
        Appareil.id_utilisateur == current_user.id
    ).first()
    if not appareil:
        raise HTTPException(status_code=404, detail="Appareil non trouvé")
    
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(appareil, field, value)
    
    db.commit()
    db.refresh(appareil)
    return {"message": "Appareil mis à jour", "appareil": appareil}

@router.delete("/{appareil_id}")
def delete_appareil(
    appareil_id: int,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    appareil = db.query(Appareil).filter(
        Appareil.id == appareil_id,
        Appareil.id_utilisateur == current_user.id
    ).first()
    if not appareil:
        raise HTTPException(status_code=404, detail="Appareil non trouvé")
    
    db.delete(appareil)
    db.commit()
    return {"message": "Appareil supprimé"} 
