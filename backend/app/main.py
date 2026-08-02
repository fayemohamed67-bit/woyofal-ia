
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routes import auth, mesures, appareils, alertes, predictions

# Créer toutes les tables dans la base de données
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Système Intelligent de Gestion Électrique",
    description="API REST pour la gestion et l'analyse de la consommation électrique",
    version="1.0.0"
)

# Configuration CORS (permet au frontend de communiquer avec l'API)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Inclusion des routes
app.include_router(auth.router, prefix="/api/auth", tags=["Authentification"])
app.include_router(mesures.router, prefix="/api/mesures", tags=["Mesures"])
app.include_router(appareils.router, prefix="/api/appareils", tags=["Appareils"])
app.include_router(alertes.router, prefix="/api/alertes", tags=["Alertes"])
app.include_router(predictions.router, prefix="/api/ia", tags=["Intelligence Artificielle"])

@app.get("/")
def root():
    return {
        "message": "Bienvenue sur l'API de Gestion Électrique IA",
        "version": "1.0.0",
        "status": "running"
    }

@app.get("/health")
def health_check():
    return {"status": "ok"}