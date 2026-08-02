import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestRegressor
from sklearn.preprocessing import StandardScaler
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.models.models import Mesure, Alerte, Appareil

class IAService:

    def __init__(self):
        self.anomaly_model = IsolationForest(contamination=0.1, random_state=42)
        self.prediction_model = RandomForestRegressor(n_estimators=100, random_state=42)
        self.scaler = StandardScaler()
        self.is_trained = False

    def get_historical_data(self, db: Session, appareil_id: int, limit: int = 100):
        mesures = db.query(Mesure).filter(
            Mesure.id_appareil == appareil_id
        ).order_by(Mesure.timestamp.desc()).limit(limit).all()
        
        if not mesures:
            return None
        
        data = [{
            "timestamp": m.timestamp,
            "valeur_kwh": m.valeur_kwh,
            "cout_estime": m.cout_estime or 0
        } for m in mesures]
        
        return pd.DataFrame(data)

    def detect_anomaly(self, db: Session, appareil_id: int, new_value: float):
        df = self.get_historical_data(db, appareil_id)
        
        if df is None or len(df) < 10:
            return self._simple_anomaly_detection(new_value, df)
        
        values = df["valeur_kwh"].values.reshape(-1, 1)
        self.anomaly_model.fit(values)
        
        prediction = self.anomaly_model.predict([[new_value]])
        score = self.anomaly_model.score_samples([[new_value]])[0]
        
        is_anomaly = prediction[0] == -1
        
        if is_anomaly:
            mean_val = df["valeur_kwh"].mean()
            deviation = abs(new_value - mean_val) / mean_val * 100
            return {
                "is_anomaly": True,
                "score": float(score),
                "deviation_percent": round(deviation, 2),
                "message": f"Consommation anormale détectée : {new_value} kWh (déviation de {deviation:.1f}% par rapport à la moyenne {mean_val:.2f} kWh)"
            }
        
        return {"is_anomaly": False, "score": float(score), "deviation_percent": 0}

    def _simple_anomaly_detection(self, value: float, df):
        if df is None or len(df) < 3:
            return {"is_anomaly": False, "score": 0, "deviation_percent": 0}
        
        mean = df["valeur_kwh"].mean()
        std = df["valeur_kwh"].std()
        
        if std == 0:
            return {"is_anomaly": False, "score": 0, "deviation_percent": 0}
        
        z_score = abs(value - mean) / std
        is_anomaly = z_score > 2.5
        
        return {
            "is_anomaly": is_anomaly,
            "score": float(-z_score),
            "deviation_percent": round(abs(value - mean) / mean * 100, 2) if mean > 0 else 0
        }

    def predict_consumption(self, db: Session, appareil_id: int, days: int = 7):
        df = self.get_historical_data(db, appareil_id, limit=200)
        
        if df is None or len(df) < 5:
            return self._generate_dummy_predictions(days)
        
        df = df.sort_values("timestamp")
        df["day_index"] = range(len(df))
        
        X = df["day_index"].values.reshape(-1, 1)
        y = df["valeur_kwh"].values
        
        self.prediction_model.fit(X, y)
        
        last_index = len(df)
        future_indices = np.array(range(last_index, last_index + days)).reshape(-1, 1)
        predictions = self.prediction_model.predict(future_indices)
        
        mean_val = df["valeur_kwh"].mean()
        std_val = df["valeur_kwh"].std()
        
        results = []
        for i, pred in enumerate(predictions):
            pred_value = max(0, float(pred))
            date = datetime.utcnow() + timedelta(days=i+1)
            results.append({
                "date": date.strftime("%Y-%m-%d"),
                "valeur_predite_kwh": round(pred_value, 4),
                "intervalle_bas": round(max(0, pred_value - std_val), 4),
                "intervalle_haut": round(pred_value + std_val, 4),
                "cout_estime": round(pred_value * 150, 2)
            })
        
        return {
            "predictions": results,
            "modele": "RandomForestRegressor",
            "precision": round(self.prediction_model.score(X, y), 3),
            "total_predit_kwh": round(sum(p["valeur_predite_kwh"] for p in results), 4),
            "total_cout_estime": round(sum(p["cout_estime"] for p in results), 2)
        }

    def _generate_dummy_predictions(self, days: int):
        results = []
        for i in range(days):
            date = datetime.utcnow() + timedelta(days=i+1)
            val = round(np.random.uniform(2.0, 8.0), 4)
            results.append({
                "date": date.strftime("%Y-%m-%d"),
                "valeur_predite_kwh": val,
                "intervalle_bas": round(val * 0.8, 4),
                "intervalle_haut": round(val * 1.2, 4),
                "cout_estime": round(val * 150, 2)
            })
        return {
            "predictions": results,
            "modele": "estimation_initiale",
            "precision": None,
            "total_predit_kwh": round(sum(p["valeur_predite_kwh"] for p in results), 4),
            "total_cout_estime": round(sum(p["cout_estime"] for p in results), 2)
        }

    def get_recommendations(self, db: Session, appareil_id: int):
        df = self.get_historical_data(db, appareil_id)
        
        recommendations = []
        
        if df is None or len(df) < 3:
            return [{
                "priorite": "info",
                "message": "Ajoutez plus de mesures pour obtenir des recommandations personnalisées."
            }]
        
        mean_val = df["valeur_kwh"].mean()
        max_val = df["valeur_kwh"].max()
        
        if max_val > mean_val * 1.5:
            recommendations.append({
                "priorite": "haute",
                "message": f"Des pics de consommation détectés ({max_val:.2f} kWh). Vérifiez les appareils actifs lors de ces pics."
            })
        
        if mean_val > 5.0:
            recommendations.append({
                "priorite": "moyenne",
                "message": f"Consommation moyenne élevée ({mean_val:.2f} kWh). Envisagez d'éteindre les appareils en veille."
            })
        else:
            recommendations.append({
                "priorite": "info",
                "message": f"Bonne consommation moyenne ({mean_val:.2f} kWh). Continuez vos bonnes habitudes !"
            })
        
        recommendations.append({
            "priorite": "info",
            "message": "Programmez vos appareils énergivores (lave-linge, chauffe-eau) en heures creuses pour réduire vos coûts."
        })
        
        return recommendations

    def estimate_autonomie(self, db: Session, user_id: int, solde_credit_fcfa: float):
        """Estime le nombre de jours restants avant épuisement du crédit
        WOYOFAL, à partir de TOUTES les mesures de TOUS les appareils de
        l'utilisateur (le crédit est partagé pour tout le foyer, pas
        appareil par appareil)."""

        appareils = db.query(Appareil).filter(Appareil.id_utilisateur == user_id).all()
        if not appareils:
            return {
                "jours_restants": None,
                "cout_journalier_moyen": 0,
                "message": "Aucun appareil enregistré pour estimer ton autonomie."
            }

        appareil_ids = [a.id for a in appareils]
        mesures = db.query(Mesure).filter(
            Mesure.id_appareil.in_(appareil_ids)
        ).order_by(Mesure.timestamp.asc()).all()

        if len(mesures) < 2:
            return {
                "jours_restants": None,
                "cout_journalier_moyen": 0,
                "message": "Pas encore assez de mesures pour estimer ton autonomie."
            }

        cout_total = sum((m.cout_estime or 0) for m in mesures)
        duree_jours = (mesures[-1].timestamp - mesures[0].timestamp).total_seconds() / 86400
        duree_jours = max(duree_jours, 1 / 24)

        cout_journalier_moyen = cout_total / duree_jours

        if cout_journalier_moyen <= 0:
            return {
                "jours_restants": None,
                "cout_journalier_moyen": 0,
                "message": "Consommation trop faible pour estimer ton autonomie."
            }

        jours_restants = solde_credit_fcfa / cout_journalier_moyen

        return {
            "jours_restants": round(jours_restants, 1),
            "cout_journalier_moyen": round(cout_journalier_moyen, 2),
            "message": self._message_autonomie(jours_restants)
        }

    def _message_autonomie(self, jours: float):
        if jours < 1:
            return "Ton crédit WOYOFAL sera épuisé dans moins d'une journée. Recharge dès maintenant."
        elif jours < 3:
            return f"Il te reste environ {jours:.1f} jours de crédit. Pense à recharger bientôt."
        else:
            return f"Il te reste environ {jours:.1f} jours de crédit au rythme de consommation actuel."

# Instance globale du service
ia_service = IAService()