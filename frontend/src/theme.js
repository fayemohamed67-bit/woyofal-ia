// Palette Woyofal IA — inspirée de l'indigo des teintures traditionnelles,
// de la terre de latérite et de l'or du mil. À importer dans les autres
// composants pour garder une seule source de vérité pour les couleurs.

const theme = {
  // Fonds
  bgNuit: '#1B2A4A',      // fond principal sombre (sidebar, page de connexion)
  bgNuitClair: '#16233d', // fond secondaire, légèrement plus clair (zone de contenu)
  surface: 'rgba(237,227,208,0.06)', // cartes sur fond sombre

  // Accents
  or: '#F2B705',          // accent principal : boutons, éléments actifs, logo
  terracotta: '#C1652F',  // accent chaud secondaire, alertes moyennes
  vertBaobab: '#3F7D58',  // succès, consommation normale
  rougeLaterite: '#B03A2E', // alertes critiques

  // Textes
  texteClair: '#EDE3D0',           // texte principal sur fond sombre
  texteClairAtténué: 'rgba(237,227,208,0.65)', // texte secondaire
  texteClairFaible: 'rgba(237,227,208,0.45)',  // légendes, placeholders

  // Bordures
  bordure: 'rgba(237,227,208,0.12)',
  bordureForte: 'rgba(242,183,5,0.35)',

  // Polices
  fontTitre: "'Fraunces', serif",
  fontTexte: "'Sora', sans-serif",
};

export default theme;