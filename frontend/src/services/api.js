import axios from 'axios';

const API_URL = 'http://127.0.0.1:8000';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' }
});

// Ajouter le token JWT automatiquement à chaque requête
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const register = (data) => api.post('/api/auth/register', data);
export const login = (data) => api.post('/api/auth/login', data);
export const getMe = () => api.get('/api/auth/me');
// 2FA
export const setup2FA = () => api.get('/api/auth/2fa/setup');
export const verify2FASetup = (code) => api.post('/api/auth/2fa/verify-setup', { code_2fa: code });
export const disable2FA = () => api.post('/api/auth/2fa/disable');
export const updateSoldeCredit = (solde) => api.put('/api/auth/solde-credit', { solde_credit_fcfa: solde });
export const getAutonomie = () => api.get('/api/auth/autonomie');

// Appareils
export const getAppareils = () => api.get('/api/appareils/');
export const createAppareil = (data) => api.post('/api/appareils/', data);
export const deleteAppareil = (id) => api.delete(`/api/appareils/${id}`);

// Mesures
export const getMesures = () => api.get('/api/mesures/');
export const getMesuresByAppareil = (id) => api.get(`/api/mesures/${id}`);
export const createMesure = (data) => api.post('/api/mesures/', data);

// Alertes
export const getAlertes = () => api.get('/api/alertes/');
export const acquitterAlerte = (id) => api.put(`/api/alertes/${id}/acquitter`);

// IA
export const getPredictions = (appareilId, days = 7) => 
  api.get(`/api/ia/predict/${appareilId}?days=${days}`);
export const getRecommendations = (appareilId) => 
  api.get(`/api/ia/recommendations/${appareilId}`);
export const checkAnomalie = (appareilId, value) => 
  api.get(`/api/ia/anomalies/${appareilId}?value=${value}`);

export default api; 
