from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.database import get_db
from app.models.models import Mesure, Appareil, Alerte
from app.services.ia_service import ia_service

router = APIRouter()

# Schéma Pydantic
class MesureCreate(BaseModel):
    valeur_kwh: float
    cout_estime: Optional[float] = None
    temperature: Optional[float] = None
    id_appareil: int

# Routes
@router.post("/", status_code=201)
def create_mesure(mesure: MesureCreate, db: Session = Depends(get_db)):
    appareil = db.query(Appareil).filter(Appareil.id == mesure.id_appareil).first()
    if not appareil:
        raise HTTPException(status_code=404, detail="Appareil non trouvé")

    # 1) On analyse la nouvelle valeur AVANT de l'insérer, pour la comparer
    #    uniquement à l'historique déjà existant (sinon elle se comparerait
    #    un peu à elle-même une fois committée).
    resultat_ia = ia_service.detect_anomaly(db, mesure.id_appareil, mesure.valeur_kwh)

    # 2) Enregistrement de la mesure (comme avant, rien ne change ici)
    new_mesure = Mesure(
        valeur_kwh=mesure.valeur_kwh,
        cout_estime=mesure.cout_estime,
        temperature=mesure.temperature,
        id_appareil=mesure.id_appareil
    )
    db.add(new_mesure)
    db.commit()
    db.refresh(new_mesure)

    # 3) Si l'IA a détecté une anomalie, on crée une Alerte pour le
    #    propriétaire de l'appareil (appareil.id_utilisateur, déjà en main
    #    grâce à la requête faite au tout début de la fonction).
    if resultat_ia["is_anomaly"]:
        nouvelle_alerte = Alerte(
            type="consommation_anormale",
            message=resultat_ia["message"],
            statut="active",
            priorite="haute" if resultat_ia["deviation_percent"] > 100 else "normale",
            id_utilisateur=appareil.id_utilisateur
        )
        db.add(nouvelle_alerte)
        db.commit()

    return {
        "message": "Mesure enregistrée",
        "id": new_mesure.id,
        "anomalie_detectee": resultat_ia["is_anomaly"]
    }

@router.get("/")
def get_mesures(db: Session = Depends(get_db)):
    mesures = db.query(Mesure).all()
    return mesures

@router.get("/{appareil_id}")
def get_mesures_by_appareil(appareil_id: int, db: Session = Depends(get_db)):
    mesures = db.query(Mesure).filter(Mesure.id_appareil == appareil_id).all()
    return mesures