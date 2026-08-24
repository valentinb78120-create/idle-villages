/* =============================================================================
 *  Save.js — Sauvegarde locale (localStorage) + import/export manuel
 * =============================================================================
 *  GUIDE
 *  V1 : sauvegarde 100% locale, aucune dépendance réseau. Le backend FastAPI
 *  (comptes + cloud save) prévu dans la spec viendra se brancher ici :
 *  il suffira d'ajouter un push/pull sur les mêmes objets JSON.
 *
 *  La clé et la fréquence de sauvegarde sont dans gameConfig.js (section save).
 * ========================================================================== */

import { GameConfig } from '../config/gameConfig.js';

/** Ecrit l'état dans localStorage. Renvoie false en cas d'échec (quota, mode
 *  privé...) — le jeu continue de tourner, seule la persistance est perdue. */
export function saveGame (state) {
  try {
    const payload = JSON.stringify(state.toJSON());
    localStorage.setItem(GameConfig.save.key, payload);
    state.lastSeen = Date.now();
    return true;
  } catch (err) {
    console.warn('[Save] Echec de la sauvegarde :', err);
    return false;
  }
}

/** Relit l'état depuis localStorage. Renvoie l'objet brut ou null. */
export function loadGame () {
  try {
    const raw = localStorage.getItem(GameConfig.save.key);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return migrate(data);
  } catch (err) {
    console.warn('[Save] Sauvegarde illisible, nouvelle partie :', err);
    return null;
  }
}

/** Supprime la sauvegarde (bouton "recommencer" des options). */
export function clearSave () {
  try { localStorage.removeItem(GameConfig.save.key); return true; }
  catch { return false; }
}

/** Migration entre versions de format. Ajouter un `case` par version cassante :
 *  chaque case transforme la donnée puis laisse couler vers la suivante. */
function migrate (data) {
  if (!data || typeof data !== 'object') return null;
  let v = data.version ?? 0;
  while (v < GameConfig.save.version) {
    switch (v) {
      // case 0: ... transformation v0 -> v1 ... break;
      default: break;
    }
    v++;
  }
  data.version = GameConfig.save.version;
  return data;
}

/** Export en chaîne base64 (pour copier/coller une sauvegarde). */
export function exportSave (state) {
  const json = JSON.stringify(state.toJSON());
  // encodeURIComponent gère les accents avant le passage en base64.
  return btoa(unescape(encodeURIComponent(json)));
}

/** Import depuis une chaîne base64. Renvoie true si la sauvegarde est valide. */
export function importSave (state, encoded) {
  try {
    const json = decodeURIComponent(escape(atob(encoded.trim())));
    const data = migrate(JSON.parse(json));
    return state.loadJSON(data);
  } catch (err) {
    console.warn('[Save] Import impossible :', err);
    return false;
  }
}

/** Installe la sauvegarde automatique. Renvoie une fonction pour l'arrêter. */
export function startAutoSave (state) {
  const interval = setInterval(() => saveGame(state), GameConfig.save.autoSaveSeconds * 1000);
  // Sauvegarde aussi quand l'onglet passe en arrière-plan (mobile : app minimisée).
  const onHide = () => { if (document.visibilityState === 'hidden') saveGame(state); };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', () => saveGame(state));
  return () => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', onHide);
  };
}
