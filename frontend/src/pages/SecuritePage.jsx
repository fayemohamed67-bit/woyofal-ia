import React, { useState } from "react";
import { setup2FA, verify2FASetup } from "../services/api";
import theme from "../theme";

function SecuritePage() {
  const [etape, setEtape] = useState("inactif");
  const [qrCode, setQrCode] = useState(null);
  const [secret, setSecret] = useState(null);
  const [code, setCode] = useState("");
  const [erreur, setErreur] = useState(null);
  const [chargement, setChargement] = useState(false);

  const demarrerActivation = async () => {
    setErreur(null);
    setChargement(true);
    try {
      const res = await setup2FA();
      setQrCode(res.data.qr_code_base64);
      setSecret(res.data.secret);
      setEtape("en_cours");
    } catch (err) {
      setErreur("Impossible de générer le QR code. Réessaie.");
    } finally {
      setChargement(false);
    }
  };

  const confirmerActivation = async () => {
    setErreur(null);
    setChargement(true);
    try {
      await verify2FASetup(code);
      setEtape("actif");
    } catch (err) {
      setErreur("Code invalide ou expiré, réessaie avec le code actuel de ton app.");
    } finally {
      setChargement(false);
    }
  };

  return (
    <div style={styles.container}>
      <h2 style={styles.titre}>🔒 Sécurité du compte</h2>

      {etape === "inactif" && (
        <div style={styles.carte}>
          <p style={styles.texte}>
            L'authentification à deux facteurs ajoute une couche de sécurité
            supplémentaire : en plus de ton mot de passe, un code généré par
            une application comme Google Authenticator te sera demandé à
            chaque connexion.
          </p>
          <button style={styles.bouton} onClick={demarrerActivation} disabled={chargement}>
            {chargement ? "Génération..." : "Activer la 2FA"}
          </button>
        </div>
      )}

      {etape === "en_cours" && (
        <div style={styles.carte}>
          <p style={styles.texte}>
            1. Ouvre <strong>Google Authenticator</strong> sur ton téléphone.<br />
            2. Appuie sur <strong>+</strong> puis <strong>Scanner un code QR</strong>.<br />
            3. Pointe la caméra vers ce QR code :
          </p>

          <div style={styles.qrWrapper}>
            <img src={qrCode} alt="QR code 2FA" style={styles.qrImage} />
          </div>

          <p style={styles.texteSecondaire}>
            Le scan ne fonctionne pas ? Ajoute la clé manuellement dans l'app :
            <br />
            <code style={styles.code}>{secret}</code>
          </p>

          <p style={styles.texte}>4. Entre le code à 6 chiffres affiché dans l'app :</p>

          <input
            type="text"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            style={styles.input}
          />

          <button style={styles.bouton} onClick={confirmerActivation} disabled={chargement || code.length !== 6}>
            {chargement ? "Vérification..." : "Confirmer et activer"}
          </button>
        </div>
      )}

      {etape === "actif" && (
        <div style={styles.carte}>
          <p style={{ ...styles.texte, color: theme.vertBaobab }}>
            ✅ L'authentification à deux facteurs est maintenant activée sur ton compte.
          </p>
        </div>
      )}

      {erreur && <p style={styles.erreur}>{erreur}</p>}
    </div>
  );
}

const styles = {
  container: { padding: "0", color: theme.texteClair, maxWidth: "480px", fontFamily: theme.fontTexte },
  titre: { fontFamily: theme.fontTitre, fontSize: "20px", fontWeight: 600, marginBottom: "16px", color: theme.texteClair },
  carte: {
    background: theme.surface,
    border: `0.5px solid ${theme.bordure}`,
    borderRadius: "12px",
    padding: "24px",
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  },
  texte: { fontSize: "14px", lineHeight: 1.6, color: theme.texteClairAtténué },
  texteSecondaire: { fontSize: "12px", color: theme.texteClairFaible },
  code: { background: "rgba(242,183,5,0.1)", color: theme.or, padding: "3px 8px", borderRadius: "4px", fontSize: "13px" },
  qrWrapper: { alignSelf: "center", background: theme.texteClair, padding: "12px", borderRadius: "10px" },
  qrImage: { width: "170px", height: "170px", display: "block" },
  input: {
    padding: "12px",
    borderRadius: "8px",
    border: `0.5px solid ${theme.bordure}`,
    background: "rgba(237,227,208,0.05)",
    color: theme.texteClair,
    fontSize: "18px",
    letterSpacing: "5px",
    textAlign: "center",
    fontFamily: theme.fontTexte,
  },
  bouton: {
    padding: "12px 16px",
    borderRadius: "8px",
    border: "none",
    background: theme.or,
    color: theme.bgNuit,
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
    fontFamily: theme.fontTexte,
  },
  erreur: { color: theme.rougeLaterite, fontSize: "13px", marginTop: "10px" },
};

export default SecuritePage;