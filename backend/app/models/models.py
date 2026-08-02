from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class Utilisateur(Base):
    __tablename__ = "utilisateurs"

    id = Column(Integer, primary_key=True, index=True)
    nom = Column(String(100), nullable=False)
    prenom = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    mot_de_passe = Column(String(255), nullable=False)
    role = Column(String(50), default="utilisateur")
    date_creation = Column(DateTime, default=datetime.utcnow)
    is_actif = Column(Boolean, default=True)
    totp_secret = Column(String(32), nullable=True)
    is_2fa_enabled = Column(Boolean, default=False)
    solde_credit_fcfa = Column(Float, default=0.0)

    appareils = relationship("Appareil", back_populates="proprietaire")
    alertes = relationship("Alerte", back_populates="utilisateur")

class Appareil(Base):
    __tablename__ = "appareils"

    id = Column(Integer, primary_key=True, index=True)
    nom = Column(String(100), nullable=False)
    type = Column(String(50))
    puissance_w = Column(Float)
    localisation = Column(String(100))
    statut = Column(String(20), default="actif")
    date_installation = Column(DateTime, default=datetime.utcnow)
    id_utilisateur = Column(Integer, ForeignKey("utilisateurs.id"))

    proprietaire = relationship("Utilisateur", back_populates="appareils")
    mesures = relationship("Mesure", back_populates="appareil")

class Mesure(Base):
    __tablename__ = "mesures"

    id = Column(Integer, primary_key=True, index=True)
    valeur_kwh = Column(Float, nullable=False)
    cout_estime = Column(Float)
    timestamp = Column(DateTime, default=datetime.utcnow)
    temperature = Column(Float)
    id_appareil = Column(Integer, ForeignKey("appareils.id"))

    appareil = relationship("Appareil", back_populates="mesures")

class Alerte(Base):
    __tablename__ = "alertes"

    id = Column(Integer, primary_key=True, index=True)
    type = Column(String(50))
    message = Column(Text)
    date_declenchement = Column(DateTime, default=datetime.utcnow)
    statut = Column(String(20), default="active")
    priorite = Column(String(20), default="normale")
    id_utilisateur = Column(Integer, ForeignKey("utilisateurs.id"))

    utilisateur = relationship("Utilisateur", back_populates="alertes")