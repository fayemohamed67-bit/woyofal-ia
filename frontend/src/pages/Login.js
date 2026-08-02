import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { login } from '../services/api';
import theme from '../theme';
import logo from '../logo.svg';

export default function Login() {
  const { loginUser } = useAuth();
  const [form, setForm] = useState({ email: '', mot_de_passe: '' });
  const [code2fa, setCode2fa] = useState('');
  const [etape, setEtape] = useState('mot_de_passe'); // 'mot_de_passe' | 'code_2fa'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Étape 1 : email + mot de passe
  const handleSubmitMotDePasse = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await login(form);

      if (res.data.requires_2fa) {
        setEtape('code_2fa');
      } else {
        loginUser(res.data.access_token, res.data.user);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  // Étape 2 : code à 6 chiffres de Google Authenticator
  const handleSubmitCode2fa = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await login({ ...form, code_2fa: code2fa });
      loginUser(res.data.access_token, res.data.user);
    } catch (err) {
      setError(err.response?.data?.detail || 'Code invalide');
    } finally {
      setLoading(false);
    }
  };

  const revenirEtapeMotDePasse = () => {
    setEtape('mot_de_passe');
    setCode2fa('');
    setError('');
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        {/* Header */}
        <div style={styles.header}>
          <img src={logo} alt="Woyofal IA" style={styles.logo} />
          <h1 style={styles.title}>Woyofal IA</h1>
          <p style={styles.subtitle}>
            {etape === 'mot_de_passe'
              ? 'Connectez-vous à votre tableau de bord'
              : "Entrez le code de votre application d'authentification"}
          </p>
        </div>

        {/* ÉTAPE 1 : email + mot de passe */}
        {etape === 'mot_de_passe' && (
          <form onSubmit={handleSubmitMotDePasse} style={styles.form}>
            {error && <div style={styles.error}>{error}</div>}

            <div style={styles.field}>
              <label style={styles.label}>Email</label>
              <input
                type="email"
                placeholder="votre@email.com"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                style={styles.input}
                required
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Mot de passe</label>
              <input
                type="password"
                placeholder="••••••••"
                value={form.mot_de_passe}
                onChange={e => setForm({ ...form, mot_de_passe: e.target.value })}
                style={styles.input}
                required
              />
            </div>

            <button type="submit" style={styles.button} disabled={loading}>
              {loading ? 'Connexion...' : 'Se connecter'}
            </button>
          </form>
        )}

        {/* ÉTAPE 2 : code 2FA */}
        {etape === 'code_2fa' && (
          <form onSubmit={handleSubmitCode2fa} style={styles.form}>
            {error && <div style={styles.error}>{error}</div>}

            <div style={styles.field}>
              <label style={styles.label}>Code à 6 chiffres</label>
              <input
                type="text"
                maxLength={6}
                placeholder="123456"
                value={code2fa}
                onChange={e => setCode2fa(e.target.value)}
                style={{ ...styles.input, textAlign: 'center', fontSize: '20px', letterSpacing: '6px' }}
                autoFocus
                required
              />
            </div>

            <button type="submit" style={styles.button} disabled={loading || code2fa.length !== 6}>
              {loading ? 'Vérification...' : 'Valider'}
            </button>

            <button type="button" onClick={revenirEtapeMotDePasse} style={styles.buttonSecondaire}>
              ← Retour
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    background: `linear-gradient(160deg, ${theme.bgNuit} 0%, #101a30 100%)`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: theme.fontTexte,
  },
  card: {
    background: theme.surface,
    border: `0.5px solid ${theme.bordure}`,
    borderRadius: '20px',
    padding: '40px',
    width: '100%',
    maxWidth: '420px',
  },
  header: { textAlign: 'center', marginBottom: '32px' },
  logo: { width: '56px', height: '56px', marginBottom: '14px', borderRadius: '14px' },
  title: { fontFamily: theme.fontTitre, color: theme.or, fontSize: '26px', fontWeight: 600, margin: '0 0 8px' },
  subtitle: { color: theme.texteClairAtténué, fontSize: '14px', margin: 0 },
  form: { display: 'flex', flexDirection: 'column', gap: '20px' },
  field: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: { color: theme.texteClairAtténué, fontSize: '13px', fontWeight: 500 },
  input: {
    padding: '12px 16px',
    borderRadius: '10px',
    border: `0.5px solid ${theme.bordure}`,
    background: 'rgba(237,227,208,0.05)',
    color: theme.texteClair,
    fontSize: '14px',
    outline: 'none',
    fontFamily: theme.fontTexte,
  },
  button: {
    padding: '14px',
    borderRadius: '10px',
    border: 'none',
    background: theme.or,
    color: theme.bgNuit,
    fontSize: '15px',
    fontWeight: 600,
    cursor: 'pointer',
    marginTop: '8px',
    fontFamily: theme.fontTexte,
  },
  buttonSecondaire: {
    padding: '10px',
    borderRadius: '10px',
    border: `0.5px solid ${theme.bordure}`,
    background: 'transparent',
    color: theme.texteClairAtténué,
    fontSize: '14px',
    cursor: 'pointer',
    fontFamily: theme.fontTexte,
  },
  error: {
    background: 'rgba(176,58,46,0.16)',
    border: `0.5px solid ${theme.rougeLaterite}`,
    color: '#e8998e',
    padding: '12px',
    borderRadius: '8px',
    fontSize: '13px',
    textAlign: 'center',
  },
};