import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getAppareils, getMesuresByAppareil, getAlertes, getPredictions, getRecommendations, createMesure, createAppareil, acquitterAlerte, getAutonomie, updateSoldeCredit } from '../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import theme from '../theme';
import logo from '../logo.svg';
import SecuritePage from './SecuritePage';

export default function Dashboard() {
  const { user, logoutUser } = useAuth();
  const [page, setPage] = useState('dashboard');
  const [appareils, setAppareils] = useState([]);
  const [mesures, setMesures] = useState([]);
  const [alertes, setAlertes] = useState([]);
  const [predictions, setPredictions] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [selectedAppareil, setSelectedAppareil] = useState(null);
  const [loading, setLoading] = useState(false);

  const [autonomie, setAutonomie] = useState(null);
  const [soldeInput, setSoldeInput] = useState('');
  const [majSoldeEnCours, setMajSoldeEnCours] = useState(false);

  const [newAppareil, setNewAppareil] = useState({ nom: '', type: '', puissance_w: '', localisation: '' });
  const [newMesure, setNewMesure] = useState({ valeur_kwh: '', cout_estime: '', temperature: '', id_appareil: '' });

  useEffect(() => {
    loadAppareils();
    loadAlertes();
    loadAutonomie();
  }, []);

  useEffect(() => {
    if (selectedAppareil) {
      loadMesures(selectedAppareil);
      loadPredictions(selectedAppareil);
      loadRecommendations(selectedAppareil);
    }
  }, [selectedAppareil, page]);

  const loadAppareils = async () => {
    try {
      const res = await getAppareils();
      setAppareils(res.data);
      if (res.data.length > 0) setSelectedAppareil(res.data[0].id);
    } catch (e) { console.error(e); }
  };

  const loadMesures = async (id) => {
    try {
      const res = await getMesuresByAppareil(id);
      setMesures(res.data.slice(-20));
    } catch (e) { console.error(e); }
  };

  const loadAlertes = async () => {
    try {
      const res = await getAlertes();
      setAlertes(res.data);
    } catch (e) { console.error(e); }
  };

  const loadPredictions = async (id) => {
    try {
      const res = await getPredictions(id, 7);
      setPredictions(res.data);
    } catch (e) { console.error(e); }
  };

  const loadRecommendations = async (id) => {
    try {
      const res = await getRecommendations(id);
      setRecommendations(res.data);
    } catch (e) { console.error(e); }
  };

  const loadAutonomie = async () => {
    try {
      const res = await getAutonomie();
      setAutonomie(res.data);
    } catch (e) { console.error(e); }
  };

  const handleAddAppareil = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await createAppareil({ ...newAppareil, puissance_w: parseFloat(newAppareil.puissance_w) });
      setNewAppareil({ nom: '', type: '', puissance_w: '', localisation: '' });
      await loadAppareils();
      alert('Appareil ajouté !');
    } catch (e) { alert('Erreur lors de l\'ajout'); }
    setLoading(false);
  };

  const handleAddMesure = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await createMesure({
        valeur_kwh: parseFloat(newMesure.valeur_kwh),
        cout_estime: parseFloat(newMesure.cout_estime) || null,
        temperature: parseFloat(newMesure.temperature) || null,
        id_appareil: parseInt(newMesure.id_appareil)
      });
      setNewMesure({ valeur_kwh: '', cout_estime: '', temperature: '', id_appareil: '' });
      if (selectedAppareil) await loadMesures(selectedAppareil);
      await loadAutonomie();
      alert('Mesure enregistrée !');
    } catch (e) { alert('Erreur lors de l\'ajout'); }
    setLoading(false);
  };

  const handleAcquitter = async (id) => {
    try {
      await acquitterAlerte(id);
      await loadAlertes();
    } catch (e) { console.error(e); }
  };

  const handleUpdateSolde = async (e) => {
    e.preventDefault();
    if (!soldeInput) return;
    setMajSoldeEnCours(true);
    try {
      await updateSoldeCredit(parseFloat(soldeInput));
      setSoldeInput('');
      await loadAutonomie();
    } catch (e) { alert('Erreur lors de la mise à jour du solde'); }
    setMajSoldeEnCours(false);
  };

  const totalKwh = mesures.reduce((s, m) => s + m.valeur_kwh, 0).toFixed(2);
  const alertesActives = alertes.filter(a => a.statut === 'active').length;

  return (
    <div style={styles.container}>
      <div style={styles.sidebar}>
        <div style={styles.logoRow}>
          <img src={logo} alt="Woyofal IA" style={styles.logoImg} />
          <span style={styles.logoText}>Woyofal IA</span>
        </div>
        <nav style={styles.nav}>
          {[
            { id: 'dashboard', label: '📊 Dashboard' },
            { id: 'appareils', label: '🔌 Appareils' },
            { id: 'mesures', label: '📈 Mesures' },
            { id: 'predictions', label: '🤖 Prédictions IA' },
            { id: 'alertes', label: `🔔 Alertes ${alertesActives > 0 ? `(${alertesActives})` : ''}` },
            { id: 'securite', label: '🔒 Sécurité' },
          ].map(item => (
            <button key={item.id} onClick={() => setPage(item.id)}
              style={{ ...styles.navBtn, ...(page === item.id ? styles.navBtnActive : {}) }}>
              {item.label}
            </button>
          ))}
        </nav>
        <button onClick={logoutUser} style={styles.logoutBtn}>🚪 Déconnexion</button>
      </div>

      <div style={styles.main}>
        <div style={styles.header}>
          <h1 style={styles.pageTitle}>
            {page === 'dashboard' && '📊 Tableau de bord'}
            {page === 'appareils' && '🔌 Gestion des appareils'}
            {page === 'mesures' && '📈 Saisie des mesures'}
            {page === 'predictions' && '🤖 Prédictions IA'}
            {page === 'alertes' && '🔔 Alertes'}
            {page === 'securite' && '🔒 Sécurité'}
          </h1>
          <div style={styles.userInfo}>👤 {user?.prenom} {user?.nom} — <span style={styles.role}>{user?.role}</span></div>
        </div>

        {page === 'dashboard' && (
          <div>
            <div style={styles.autonomieCard}>
              <div style={styles.autonomieLeft}>
                <div style={styles.autonomieLabel}>⚡ Autonomie crédit WOYOFAL</div>
                {autonomie?.jours_restants !== null && autonomie?.jours_restants !== undefined ? (
                  <>
                    <div style={{
                      ...styles.autonomieValue,
                      color: autonomie.jours_restants < 1 ? theme.rougeLaterite : autonomie.jours_restants < 3 ? theme.or : theme.vertBaobab
                    }}>
                      {autonomie.jours_restants} jours restants
                    </div>
                    <div style={styles.autonomieSousTexte}>
                      {autonomie.message} · ~{autonomie.cout_journalier_moyen} FCFA/jour
                    </div>
                  </>
                ) : (
                  <div style={styles.autonomieSousTexte}>
                    {autonomie?.message || 'Renseigne ton solde de crédit pour voir ton autonomie estimée.'}
                  </div>
                )}
              </div>
              <form onSubmit={handleUpdateSolde} style={styles.autonomieForm}>
                <input
                  type="number"
                  placeholder="Solde après recharge (FCFA)"
                  value={soldeInput}
                  onChange={e => setSoldeInput(e.target.value)}
                  style={styles.input}
                />
                <button type="submit" style={styles.btnPrimary} disabled={majSoldeEnCours}>
                  {majSoldeEnCours ? 'Mise à jour...' : 'Mettre à jour'}
                </button>
              </form>
            </div>

            <div style={styles.kpiGrid}>
              <div style={styles.kpiCard}>
                <div style={styles.kpiIcon}>⚡</div>
                <div style={styles.kpiValue}>{totalKwh} kWh</div>
                <div style={styles.kpiLabel}>Consommation totale</div>
              </div>
              <div style={styles.kpiCard}>
                <div style={styles.kpiIcon}>🔌</div>
                <div style={styles.kpiValue}>{appareils.length}</div>
                <div style={styles.kpiLabel}>Appareils connectés</div>
              </div>
              <div style={styles.kpiCard}>
                <div style={styles.kpiIcon}>🔔</div>
                <div style={{ ...styles.kpiValue, color: alertesActives > 0 ? theme.rougeLaterite : theme.vertBaobab }}>{alertesActives}</div>
                <div style={styles.kpiLabel}>Alertes actives</div>
              </div>
              <div style={styles.kpiCard}>
                <div style={styles.kpiIcon}>📊</div>
                <div style={styles.kpiValue}>{mesures.length}</div>
                <div style={styles.kpiLabel}>Mesures enregistrées</div>
              </div>
            </div>

            {appareils.length > 0 && (
              <div style={styles.section}>
                <label style={styles.label}>Appareil sélectionné : </label>
                <select value={selectedAppareil || ''} onChange={e => setSelectedAppareil(parseInt(e.target.value))} style={styles.select}>
                  {appareils.map(a => <option key={a.id} value={a.id}>{a.nom}</option>)}
                </select>
              </div>
            )}

            {mesures.length > 0 && (
              <div style={styles.chartCard}>
                <h3 style={styles.chartTitle}>📈 Évolution de la consommation</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={mesures.map((m, i) => ({ name: `M${i + 1}`, kwh: m.valeur_kwh }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme.bordure} />
                    <XAxis dataKey="name" stroke={theme.texteClairFaible} />
                    <YAxis stroke={theme.texteClairFaible} />
                    <Tooltip contentStyle={{ background: theme.bgNuit, border: `0.5px solid ${theme.bordure}`, color: theme.texteClair }} />
                    <Line type="monotone" dataKey="kwh" stroke={theme.or} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {recommendations.length > 0 && (
              <div style={styles.chartCard}>
                <h3 style={styles.chartTitle}>💡 Recommandations IA</h3>
                {recommendations.map((r, i) => (
                  <div key={i} style={{ ...styles.recommCard, borderLeft: `3px solid ${r.priorite === 'haute' ? theme.rougeLaterite : r.priorite === 'moyenne' ? theme.or : theme.vertBaobab}` }}>
                    <span style={styles.recommPrio}>{r.priorite === 'haute' ? '🔴' : r.priorite === 'moyenne' ? '🟡' : '🟢'}</span>
                    {r.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {page === 'appareils' && (
          <div>
            <div style={styles.chartCard}>
              <h3 style={styles.chartTitle}>➕ Ajouter un appareil</h3>
              <form onSubmit={handleAddAppareil} style={styles.formGrid}>
                <input placeholder="Nom *" value={newAppareil.nom} onChange={e => setNewAppareil({ ...newAppareil, nom: e.target.value })} style={styles.input} required />
                <input placeholder="Type (ex: climatiseur)" value={newAppareil.type} onChange={e => setNewAppareil({ ...newAppareil, type: e.target.value })} style={styles.input} />
                <input placeholder="Puissance (W)" type="number" value={newAppareil.puissance_w} onChange={e => setNewAppareil({ ...newAppareil, puissance_w: e.target.value })} style={styles.input} />
                <input placeholder="Localisation" value={newAppareil.localisation} onChange={e => setNewAppareil({ ...newAppareil, localisation: e.target.value })} style={styles.input} />
                <button type="submit" style={styles.btnPrimary} disabled={loading}>{loading ? 'Ajout...' : 'Ajouter'}</button>
              </form>
            </div>

            <div style={styles.chartCard}>
              <h3 style={styles.chartTitle}>🔌 Mes appareils ({appareils.length})</h3>
              {appareils.length === 0 ? (
                <p style={{ color: theme.texteClairFaible }}>Aucun appareil. Ajoutez-en un ci-dessus.</p>
              ) : (
                <div style={styles.tableWrapper}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        {['ID', 'Nom', 'Type', 'Puissance', 'Localisation', 'Statut'].map(h => (
                          <th key={h} style={styles.th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {appareils.map(a => (
                        <tr key={a.id}>
                          <td style={styles.td}>{a.id}</td>
                          <td style={styles.td}>{a.nom}</td>
                          <td style={styles.td}>{a.type || '-'}</td>
                          <td style={styles.td}>{a.puissance_w ? `${a.puissance_w} W` : '-'}</td>
                          <td style={styles.td}>{a.localisation || '-'}</td>
                          <td style={styles.td}><span style={{ color: theme.vertBaobab }}>{a.statut}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {page === 'mesures' && (
          <div>
            <div style={styles.chartCard}>
              <h3 style={styles.chartTitle}>➕ Enregistrer une mesure</h3>
              <form onSubmit={handleAddMesure} style={styles.formGrid}>
                <select value={newMesure.id_appareil} onChange={e => setNewMesure({ ...newMesure, id_appareil: e.target.value })} style={styles.input} required>
                  <option value="">Sélectionner un appareil *</option>
                  {appareils.map(a => <option key={a.id} value={a.id}>{a.nom}</option>)}
                </select>
                <input placeholder="Valeur kWh *" type="number" step="0.0001" value={newMesure.valeur_kwh} onChange={e => setNewMesure({ ...newMesure, valeur_kwh: e.target.value })} style={styles.input} required />
                <input placeholder="Coût estimé (FCFA)" type="number" value={newMesure.cout_estime} onChange={e => setNewMesure({ ...newMesure, cout_estime: e.target.value })} style={styles.input} />
                <input placeholder="Température (°C)" type="number" value={newMesure.temperature} onChange={e => setNewMesure({ ...newMesure, temperature: e.target.value })} style={styles.input} />
                <button type="submit" style={styles.btnPrimary} disabled={loading}>{loading ? 'Enregistrement...' : 'Enregistrer'}</button>
              </form>
            </div>
          </div>
        )}

        {page === 'predictions' && (
          <div>
            {appareils.length > 0 && (
              <div style={styles.section}>
                <label style={styles.label}>Appareil : </label>
                <select value={selectedAppareil || ''} onChange={e => setSelectedAppareil(parseInt(e.target.value))} style={styles.select}>
                  {appareils.map(a => <option key={a.id} value={a.id}>{a.nom}</option>)}
                </select>
              </div>
            )}

            {predictions && (
              <div style={styles.chartCard}>
                <h3 style={styles.chartTitle}>🤖 Prédictions sur 7 jours — Modèle : {predictions.modele}</h3>
                {predictions.precision && <p style={{ color: theme.texteClairFaible, marginBottom: '16px' }}>Précision du modèle : {(predictions.precision * 100).toFixed(1)}%</p>}
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={predictions.predictions}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme.bordure} />
                    <XAxis dataKey="date" stroke={theme.texteClairFaible} tick={{ fontSize: 11 }} />
                    <YAxis stroke={theme.texteClairFaible} />
                    <Tooltip contentStyle={{ background: theme.bgNuit, border: `0.5px solid ${theme.bordure}`, color: theme.texteClair }} />
                    <Bar dataKey="valeur_predite_kwh" fill={theme.or} name="kWh prédit" />
                  </BarChart>
                </ResponsiveContainer>
                <div style={styles.kpiGrid}>
                  <div style={styles.kpiCard}>
                    <div style={styles.kpiValue}>{predictions.total_predit_kwh} kWh</div>
                    <div style={styles.kpiLabel}>Total prédit (7j)</div>
                  </div>
                  <div style={styles.kpiCard}>
                    <div style={styles.kpiValue}>{predictions.total_cout_estime} FCFA</div>
                    <div style={styles.kpiLabel}>Coût estimé (7j)</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {page === 'alertes' && (
          <div style={styles.chartCard}>
            <h3 style={styles.chartTitle}>🔔 Alertes ({alertes.length})</h3>
            {alertes.length === 0 ? (
              <p style={{ color: theme.texteClairFaible }}>Aucune alerte.</p>
            ) : (
              alertes.map(a => (
                <div key={a.id} style={{ ...styles.alerteCard, borderLeft: `3px solid ${a.statut === 'active' ? theme.rougeLaterite : theme.vertBaobab}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ color: a.statut === 'active' ? theme.rougeLaterite : theme.vertBaobab, fontWeight: 600 }}>
                        {a.statut === 'active' ? '🔴' : '✅'} {a.type}
                      </span>
                      <p style={{ color: theme.texteClairAtténué, margin: '4px 0' }}>{a.message}</p>
                      <small style={{ color: theme.texteClairFaible }}>{new Date(a.date_declenchement).toLocaleString()}</small>
                    </div>
                    {a.statut === 'active' && (
                      <button onClick={() => handleAcquitter(a.id)} style={styles.btnSmall}>Acquitter</button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {page === 'securite' && <SecuritePage />}
      </div>
    </div>
  );
}

const styles = {
  container: { display: 'flex', minHeight: '100vh', background: theme.bgNuitClair, fontFamily: theme.fontTexte, color: theme.texteClair },
  sidebar: { width: '230px', background: theme.bgNuit, display: 'flex', flexDirection: 'column', padding: '24px 16px', borderRight: `0.5px solid ${theme.bordure}` },
  logoRow: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '32px', padding: '0 4px' },
  logoImg: { width: '36px', height: '36px', borderRadius: '10px' },
  logoText: { fontFamily: theme.fontTitre, fontSize: '17px', fontWeight: 600, color: theme.or },
  nav: { display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 },
  navBtn: { padding: '12px 16px', borderRadius: '10px', border: 'none', background: 'transparent', color: theme.texteClairAtténué, cursor: 'pointer', textAlign: 'left', fontSize: '14px', fontFamily: theme.fontTexte, transition: 'all 0.2s' },
  navBtnActive: { background: 'rgba(242,183,5,0.14)', color: theme.or, fontWeight: 600 },
  logoutBtn: { padding: '10px', borderRadius: '10px', border: `0.5px solid ${theme.rougeLaterite}`, background: 'transparent', color: theme.rougeLaterite, cursor: 'pointer', fontSize: '13px', fontFamily: theme.fontTexte },
  main: { flex: 1, padding: '28px', overflowY: 'auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px' },
  pageTitle: { fontFamily: theme.fontTitre, fontSize: '24px', fontWeight: 600, margin: 0, color: theme.texteClair },
  userInfo: { color: theme.texteClairAtténué, fontSize: '14px' },
  role: { color: theme.or, fontWeight: 600 },
  autonomieCard: {
    background: 'linear-gradient(135deg, rgba(242,183,5,0.10), rgba(237,227,208,0.03))',
    border: `0.5px solid ${theme.bordureForte}`,
    borderRadius: '14px',
    padding: '22px 24px',
    marginBottom: '24px',
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '16px',
  },
  autonomieLeft: { minWidth: '240px' },
  autonomieLabel: { fontSize: '13px', color: theme.texteClairAtténué, marginBottom: '6px' },
  autonomieValue: { fontFamily: theme.fontTitre, fontSize: '28px', fontWeight: 600 },
  autonomieSousTexte: { fontSize: '13px', color: theme.texteClairAtténué, marginTop: '4px' },
  autonomieForm: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px', marginBottom: '24px' },
  kpiCard: { background: theme.surface, border: `0.5px solid ${theme.bordure}`, borderRadius: '12px', padding: '20px', textAlign: 'center' },
  kpiIcon: { fontSize: '26px', marginBottom: '8px' },
  kpiValue: { fontSize: '22px', fontWeight: 600, color: theme.or, fontFamily: theme.fontTitre },
  kpiLabel: { color: theme.texteClairAtténué, fontSize: '12px', marginTop: '4px' },
  chartCard: { background: theme.surface, border: `0.5px solid ${theme.bordure}`, borderRadius: '12px', padding: '24px', marginBottom: '24px' },
  chartTitle: { margin: '0 0 16px', fontSize: '16px', fontWeight: 600, color: theme.texteClair },
  section: { marginBottom: '16px' },
  label: { color: theme.texteClairAtténué, fontSize: '14px', marginRight: '8px' },
  select: { padding: '8px 12px', borderRadius: '8px', border: `0.5px solid ${theme.bordure}`, background: theme.bgNuit, color: theme.texteClair, fontSize: '14px', fontFamily: theme.fontTexte },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' },
  input: { padding: '10px 14px', borderRadius: '8px', border: `0.5px solid ${theme.bordure}`, background: 'rgba(237,227,208,0.05)', color: theme.texteClair, fontSize: '14px', fontFamily: theme.fontTexte },
  btnPrimary: { padding: '10px 20px', borderRadius: '8px', border: 'none', background: theme.or, color: theme.bgNuit, fontWeight: 600, cursor: 'pointer', fontSize: '14px', fontFamily: theme.fontTexte },
  btnSmall: { padding: '6px 12px', borderRadius: '6px', border: 'none', background: theme.or, color: theme.bgNuit, cursor: 'pointer', fontSize: '12px', fontFamily: theme.fontTexte, fontWeight: 600 },
  tableWrapper: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { padding: '12px', textAlign: 'left', borderBottom: `0.5px solid ${theme.bordure}`, color: theme.or, fontSize: '13px' },
  td: { padding: '12px', borderBottom: '0.5px solid rgba(237,227,208,0.05)', fontSize: '14px', color: theme.texteClairAtténué },
  recommCard: { padding: '12px 16px', borderRadius: '8px', background: 'rgba(237,227,208,0.03)', marginBottom: '8px', fontSize: '14px', color: theme.texteClairAtténué },
  recommPrio: { marginRight: '8px' },
  alerteCard: { padding: '16px', borderRadius: '8px', background: 'rgba(237,227,208,0.03)', marginBottom: '12px' },
};