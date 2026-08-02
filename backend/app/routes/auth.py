from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from pydantic import BaseModel
from typing import Optional
import pyotp
import qrcode
import io
import base64
from app.database import get_db
from app.models.models import Utilisateur
from app.core.security import create_access_token, get_current_user
from app.services.ia_service import ia_service

router = APIRouter()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

class UtilisateurCreate(BaseModel):
    nom: str
    prenom: str
    email: str
    mot_de_passe: str
    role: str = "utilisateur"

class UtilisateurLogin(BaseModel):
    email: str
    mot_de_passe: str
    code_2fa: Optional[str] = None

class Verify2FA(BaseModel):
    code_2fa: str

class SoldeCreditUpdate(BaseModel):
    solde_credit_fcfa: float

def hash_password(password: str):
    return pwd_context.hash(password)

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

@router.post("/register", status_code=201)
def register(user: UtilisateurCreate, db: Session = Depends(get_db)):
    existing = db.query(Utilisateur).filter(Utilisateur.email == user.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email déjà utilisé")
    new_user = Utilisateur(
        nom=user.nom,
        prenom=user.prenom,
        email=user.email,
        mot_de_passe=hash_password(user.mot_de_passe),
        role=user.role
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "Utilisateur créé avec succès", "id": new_user.id}


@router.post("/login")
def login(credentials: UtilisateurLogin, db: Session = Depends(get_db)):
    user = db.query(Utilisateur).filter(Utilisateur.email == credentials.email).first()
    if not user or not verify_password(credentials.mot_de_passe, user.mot_de_passe):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")

    if user.is_2fa_enabled:
        if not credentials.code_2fa:
            return {"requires_2fa": True, "message": "Code d'authentification à deux facteurs requis"}

        totp = pyotp.TOTP(user.totp_secret)
        if not totp.verify(credentials.code_2fa, valid_window=1):
            raise HTTPException(status_code=401, detail="Code 2FA incorrect")

    token = create_access_token(data={"sub": user.email, "role": user.role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "nom": user.nom,
            "prenom": user.prenom,
            "email": user.email,
            "role": user.role
        }
    }


@router.get("/me")
def get_me(current_user: Utilisateur = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "nom": current_user.nom,
        "prenom": current_user.prenom,
        "email": current_user.email,
        "role": current_user.role,
        "solde_credit_fcfa": current_user.solde_credit_fcfa
    }


# --------------------- 2FA ---------------------

@router.get("/2fa/setup")
def setup_2fa(
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    secret = pyotp.random_base32()
    current_user.totp_secret = secret
    db.commit()

    uri = pyotp.totp.TOTP(secret).provisioning_uri(
        name=current_user.email,
        issuer_name="WOYOFAL Énergie IA"
    )

    img = qrcode.make(uri)
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    qr_base64 = base64.b64encode(buffer.getvalue()).decode()

    return {
        "secret": secret,
        "qr_code_base64": f"data:image/png;base64,{qr_base64}"
    }


@router.post("/2fa/verify-setup")
def verify_2fa_setup(
    data: Verify2FA,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    if not current_user.totp_secret:
        raise HTTPException(status_code=400, detail="Aucune configuration 2FA en cours. Appelle d'abord /2fa/setup")

    totp = pyotp.TOTP(current_user.totp_secret)
    if not totp.verify(data.code_2fa, valid_window=1):
        raise HTTPException(status_code=401, detail="Code invalide, réessaie")

    current_user.is_2fa_enabled = True
    db.commit()
    return {"message": "Authentification à deux facteurs activée avec succès"}


@router.post("/2fa/disable")
def disable_2fa(
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    current_user.is_2fa_enabled = False
    current_user.totp_secret = None
    db.commit()
    return {"message": "Authentification à deux facteurs désactivée"}


# --------------------- Crédit WOYOFAL ---------------------

@router.put("/solde-credit")
def update_solde_credit(
    data: SoldeCreditUpdate,
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    """Met à jour le solde de crédit WOYOFAL de l'utilisateur connecté,
    par exemple juste après une recharge."""
    current_user.solde_credit_fcfa = data.solde_credit_fcfa
    db.commit()
    return {
        "message": "Solde mis à jour",
        "solde_credit_fcfa": current_user.solde_credit_fcfa
    }


@router.get("/autonomie")
def get_autonomie(
    db: Session = Depends(get_db),
    current_user: Utilisateur = Depends(get_current_user)
):
    """Estime le nombre de jours restants avant épuisement du crédit
    WOYOFAL, à partir de la consommation réelle de tous les appareils
    de l'utilisateur."""
    return ia_service.estimate_autonomie(db, current_user.id, current_user.solde_credit_fcfa or 0.0)