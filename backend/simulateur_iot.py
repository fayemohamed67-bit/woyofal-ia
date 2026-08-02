"""
Simulateur d'objets IoT pour l'application WOYOFAL.

Principe :
- Chaque appareil enregistré en base a un "profil" de consommation.
- Toutes les N secondes, on génère une mesure réaliste pour chaque appareil actif.
- La mesure est envoyée à l'API FastAPI via une requête POST, exactement
  comme le ferait un vrai compteur connecté.

Pour l'utiliser : adapte simplement BASE_URL et le format du payload
à ta route réelle (regarde ton fichier mesures.py / routes/mesures.py).
"""

import time
import random
import math
import requests
from datetime import datetime, timezone

BASE_URL = "http://127.0.0.1:8000/api"  # adapte selon ton backend
INTERVALLE_SECONDES = 30                 # fréquence de génération des mesures
TARIF_FCFA_PAR_KWH = 129.0               # tarif indicatif SENELEC (à ajuster)

# ---------------------------------------------------------------------
# 1) Profils de consommation par type d'appareil
#    (puissance nominale en kWh "instantané", plages d'usage typiques,
#    variabilité naturelle)
# ---------------------------------------------------------------------
PROFILS = {
    "refrigerateur": {"puissance_base": 0.15, "heures_actives": list(range(0, 24)), "variabilite": 0.02},
    "climatiseur":   {"puissance_base": 1.20, "heures_actives": list(range(12, 18)), "variabilite": 0.15},
    "eclairage":     {"puissance_base": 0.06, "heures_actives": list(range(18, 23)), "variabilite": 0.01},
    "four":          {"puissance_base": 2.00, "heures_actives": [12, 13, 19, 20], "variabilite": 0.30},
    "lave_linge":    {"puissance_base": 1.00, "heures_actives": [9, 10, 18], "variabilite": 0.10},
}

# Probabilité qu'une mesure donnée soit volontairement anormale
# (utile pour tester l'Isolation Forest)
PROBA_ANOMALIE = 0.03
FACTEUR_ANOMALIE = 4.0  # une anomalie multiplie la conso normale par ce facteur


def normaliser_type(type_brut: str) -> str:
    """Le champ 'type' est du texte libre saisi par l'utilisateur en React
    (pas d'enum côté backend) -> on normalise (minuscules, sans accents,
    espaces->underscore) avant de chercher un profil correspondant."""
    if not type_brut:
        return "eclairage"
    t = type_brut.strip().lower()
    t = (t.replace("é", "e").replace("è", "e").replace("ê", "e")
           .replace("à", "a").replace("î", "i").replace(" ", "_"))
    return t


def generer_mesure(type_appareil: str, heure_actuelle: int) -> float:
    """Calcule une valeur de consommation kWh plausible pour un appareil,
    à un instant donné, avec un peu de bruit et parfois une anomalie."""
    cle = normaliser_type(type_appareil)
    if cle not in PROFILS:
        print(f"   [!] type d'appareil non reconnu : '{type_appareil}' -> profil par défaut utilisé")
    profil = PROFILS.get(cle, PROFILS["eclairage"])

    # composante de base : 0 si l'appareil n'est normalement pas utilisé à cette heure
    actif = heure_actuelle in profil["heures_actives"]
    base = profil["puissance_base"] if actif else profil["puissance_base"] * 0.05

    # composante cyclique légère (variation douce dans la journée)
    cycle = 1 + 0.1 * math.sin((heure_actuelle / 24) * 2 * math.pi)

    # bruit aléatoire naturel
    bruit = random.uniform(-profil["variabilite"], profil["variabilite"])

    valeur = max(0.0, base * cycle + bruit)

    # anomalie volontaire et contrôlée (pour tester la détection)
    est_anomalie = random.random() < PROBA_ANOMALIE
    if est_anomalie:
        valeur *= FACTEUR_ANOMALIE

    return round(valeur, 4), est_anomalie


def temperature_ambiante(heure_actuelle: int) -> float:
    """Petite simulation de la température ambiante à Dakar (profil tropical
    simplifié : plus frais la nuit, plus chaud en milieu d'après-midi)."""
    base = 27.0
    variation = 5.0 * math.sin(((heure_actuelle - 9) / 24) * 2 * math.pi)
    bruit = random.uniform(-0.5, 0.5)
    return round(base + variation + bruit, 1)


def envoyer_mesure(id_appareil: int, valeur_kwh: float, heure_actuelle: int):
    """Envoie la mesure à l'API, comme le ferait un vrai compteur.
    Correspond exactement au schéma MesureCreate de mesures.py :
    valeur_kwh, cout_estime (optionnel), temperature (optionnel), id_appareil.
    Pas de timestamp envoyé : c'est le modèle Mesure côté serveur qui doit
    le générer par défaut. Pas de token non plus : la route POST /mesures/
    n'est protégée par aucun Depends d'authentification."""
    payload = {
        "valeur_kwh": valeur_kwh,
        "cout_estime": round(valeur_kwh * TARIF_FCFA_PAR_KWH, 2),
        "temperature": temperature_ambiante(heure_actuelle),
        "id_appareil": id_appareil,
    }
    try:
        r = requests.post(f"{BASE_URL}/mesures/", json=payload, timeout=5)
        r.raise_for_status()
        print(f"[OK] Appareil {id_appareil} -> {valeur_kwh} kWh (id mesure={r.json().get('id')})")
    except requests.RequestException as e:
        print(f"[ERREUR] Envoi mesure appareil {id_appareil} : {e}")


def recuperer_appareils(token: str):
    """Récupère la liste des appareils enregistrés via l'API.
    GET /appareils/ est protégée par get_current_user -> un token est
    obligatoire, et l'API ne renvoie QUE les appareils de l'utilisateur
    propriétaire du token (filtre id_utilisateur == current_user.id).

    Conséquence importante : ce simulateur ne peut générer des mesures
    QUE pour un seul compte utilisateur à la fois (celui dont on a le
    token). Pour simuler plusieurs abonnés WOYOFAL en parallèle, il
    faudrait soit un compte "démo" unique pour la soutenance, soit
    lancer une instance du simulateur par utilisateur (un token chacun)."""
    headers = {"Authorization": f"Bearer {token}"}
    r = requests.get(f"{BASE_URL}/appareils/", headers=headers, timeout=5)
    r.raise_for_status()
    return r.json()  # liste de dicts {id, nom, type, puissance_w, ...}


def se_connecter(email: str, mot_de_passe: str) -> str:
    """Récupère un token JWT en s'authentifiant comme le ferait le frontend.
    Correspond exactement à app/routers/auth.py :
    POST /auth/login avec {"email", "mot_de_passe"} -> {"access_token", ...}."""
    r = requests.post(
        f"{BASE_URL}/auth/login",
        json={"email": email, "mot_de_passe": mot_de_passe},
        timeout=5,
    )
    r.raise_for_status()
    return r.json()["access_token"]


def boucle_simulation(token: str):
    """Boucle principale : à intervalle régulier, génère et envoie
    une mesure pour chaque appareil actif du compte authentifié."""
    print("Démarrage du simulateur IoT WOYOFAL...")
    while True:
        heure_actuelle = datetime.now().hour
        try:
            appareils = recuperer_appareils(token)
        except requests.RequestException as e:
            print(f"[ERREUR] Impossible de récupérer les appareils : {e}")
            time.sleep(INTERVALLE_SECONDES)
            continue

        for appareil in appareils:
            valeur, anomalie = generer_mesure(appareil.get("type"), heure_actuelle)
            envoyer_mesure(appareil["id"], valeur, heure_actuelle)
            if anomalie:
                print(f"   -> anomalie volontaire injectée pour l'appareil {appareil['id']}")

        time.sleep(INTERVALLE_SECONDES)


if __name__ == "__main__":
    # Compte "démo" utilisé par le simulateur -> crée-le une fois via
    # l'interface React (inscription), puis réutilise-le ici.
    EMAIL_DEMO = "fayemohamed67@gmail.com"
    MDP_DEMO = "tabaraT2"

    jwt_token = se_connecter(EMAIL_DEMO, MDP_DEMO)
    print("Connecté, token JWT obtenu.")
    boucle_simulation(jwt_token)