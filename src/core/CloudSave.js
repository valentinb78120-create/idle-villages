/* =============================================================================
 *  CloudSave.js — Client du backend (comptes + sauvegarde cloud)
 * =============================================================================
 *  GUIDE
 *  Couche OPTIONNELLE par-dessus la sauvegarde locale. Règle absolue de ce
 *  module : **le jeu doit rester entièrement jouable sans lui**. Backend
 *  éteint, hors-ligne, compte inexistant — rien de tout ça ne doit empêcher
 *  de jouer. C'est pour ça qu'aucune fonction ici ne lève d'exception : elles
 *  renvoient toutes `{ ok, ... }` et c'est à l'appelant de décider quoi
 *  afficher.
 *
 *  La sauvegarde LOCALE (Save.js) reste la référence pendant la partie ; le
 *  cloud sert à la transporter d'un appareil à l'autre.
 *
 *  Ce module ne connaît ni Phaser ni le DOM (règle du projet : `src/core/`
 *  reste testable en Node). Il utilise `fetch`, disponible aussi bien dans le
 *  navigateur que dans Node moderne.
 *
 *  CONFLIT ENTRE APPAREILS
 *  Le serveur numérote chaque sauvegarde (`revision`). On mémorise la
 *  dernière révision connue et on la renvoie à chaque envoi : si un autre
 *  appareil a sauvegardé entre-temps, le serveur refuse (409) au lieu
 *  d'écraser. À l'appelant de demander au joueur quelle version garder, puis
 *  de rappeler `push(state, { force: true })`.
 * ========================================================================== */

/** Adresse du backend. En développement, le serveur FastAPI tourne sur 8000
 *  (voir server/README.md). À remplacer par l'URL réelle en production. */
const DEFAULT_BASE_URL = 'http://127.0.0.1:8000';

/** Clés de stockage local pour le jeton et la révision connue. Préfixées
 *  comme le reste du jeu pour ne pas entrer en collision avec autre chose. */
const TOKEN_KEY = 'idle-villages:cloud-token';
const USER_KEY = 'idle-villages:cloud-user';
const REVISION_KEY = 'idle-villages:cloud-revision';

/** Délai au-delà duquel on abandonne une requête, en millisecondes. Sans ça,
 *  un serveur injoignable laisserait l'interface en attente indéfiniment. */
const TIMEOUT_MS = 8000;

export class CloudSave {
  constructor (baseUrl = DEFAULT_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.token = safeGet(TOKEN_KEY);
    this.username = safeGet(USER_KEY);
    const rev = safeGet(REVISION_KEY);
    this.revision = rev ? Number(rev) : null;
  }

  /** true si un jeton est mémorisé (pas une garantie qu'il soit encore valide :
   *  seul `refresh()` peut le confirmer auprès du serveur). */
  get isLoggedIn () { return Boolean(this.token); }

  // ------------------------------------------------------------- BAS NIVEAU

  /** Appel HTTP. Ne lève JAMAIS : renvoie toujours `{ ok, status, data, error }`.
   *  C'est ce qui permet à l'appelant de traiter une panne réseau exactement
   *  comme une erreur métier, sans try/catch partout. */
  async _request (path, { method = 'GET', body = null, auth = true } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const headers = {};
      if (body) headers['Content-Type'] = 'application/json';
      if (auth && this.token) headers.Authorization = `Bearer ${this.token}`;

      const res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      // Une réponse d'erreur peut ne pas être du JSON (proxy, 502...) :
      // on ne suppose jamais le format.
      let data = null;
      try { data = await res.json(); } catch { data = null; }

      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          data,
          error: data?.detail ?? `Erreur serveur (${res.status}).`,
        };
      }
      return { ok: true, status: res.status, data, error: null };
    } catch (err) {
      // Panne réseau, serveur éteint, ou délai dépassé.
      const isTimeout = err?.name === 'AbortError';
      return {
        ok: false,
        status: 0,
        data: null,
        error: isTimeout
          ? 'Le serveur ne répond pas (délai dépassé).'
          : 'Serveur injoignable. Le jeu continue en local.',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  _setSession (data) {
    this.token = data.access_token;
    this.username = data.username;
    safeSet(TOKEN_KEY, this.token);
    safeSet(USER_KEY, this.username);
  }

  _setRevision (revision) {
    this.revision = revision;
    safeSet(REVISION_KEY, String(revision));
  }

  // --------------------------------------------------------------- COMPTES

  /** Le backend est-il joignable ? À appeler avant de proposer la connexion,
   *  pour ne pas afficher un formulaire qui ne peut pas marcher. */
  async health () {
    const r = await this._request('/health', { auth: false });
    return r.ok;
  }

  async register (username, password) {
    const r = await this._request('/auth/register', {
      method: 'POST', body: { username, password }, auth: false,
    });
    if (r.ok) this._setSession(r.data);
    return r;
  }

  async login (username, password) {
    const r = await this._request('/auth/login', {
      method: 'POST', body: { username, password }, auth: false,
    });
    if (r.ok) this._setSession(r.data);
    return r;
  }

  /** Vérifie que le jeton mémorisé est encore valide et le renouvelle.
   *  À appeler au démarrage : un jeton expiré est effacé silencieusement,
   *  le joueur repart simplement en mode local. */
  async refresh () {
    if (!this.token) return { ok: false, status: 401, error: 'Non connecté.' };
    const r = await this._request('/auth/me');
    if (r.ok) this._setSession(r.data);
    else if (r.status === 401) this.logout();
    return r;
  }

  /** Déconnexion locale. Le jeton n'est pas révoqué côté serveur (il expirera
   *  de lui-même) : suffisant ici, le jeu n'ayant rien de sensible à protéger
   *  au-delà de la sauvegarde elle-même. */
  logout () {
    this.token = null;
    this.username = null;
    this.revision = null;
    safeRemove(TOKEN_KEY);
    safeRemove(USER_KEY);
    safeRemove(REVISION_KEY);
  }

  // ---------------------------------------------------------- SAUVEGARDE

  /** Envoie l'état courant vers le cloud.
   *  @param {object} state  l'instance GameState
   *  @param {object} opts   { force } — `force: true` écrase la version
   *                         distante malgré un conflit (choix du joueur)
   *  @returns {{ ok, status, error, conflict }} */
  async push (state, { force = false } = {}) {
    if (!this.token) return { ok: false, status: 401, error: 'Non connecté.', conflict: false };

    const r = await this._request('/saves/me', {
      method: 'POST',
      body: { payload: state.toJSON(), base_revision: this.revision, force },
    });

    if (r.ok) this._setRevision(r.data.revision);
    // 409 = un autre appareil a sauvegardé entre-temps. Ce n'est pas une
    // panne : c'est une décision à faire prendre au joueur.
    return { ...r, conflict: r.status === 409 };
  }

  /** Récupère la sauvegarde distante SANS l'appliquer.
   *  Volontairement séparé de `pull()` : appliquer une sauvegarde écrase la
   *  partie en cours, ça ne doit jamais arriver en tâche de fond. */
  async fetchRemote () {
    if (!this.token) return { ok: false, status: 401, error: 'Non connecté.' };
    return this._request('/saves/me');
  }

  /** Métadonnées distantes seules (léger) : permet de savoir s'il existe une
   *  sauvegarde plus avancée ailleurs sans télécharger tout le JSON. */
  async fetchRemoteMeta () {
    if (!this.token) return { ok: false, status: 401, error: 'Non connecté.' };
    return this._request('/saves/me/meta');
  }

  /** Récupère la sauvegarde distante ET l'applique à l'état du jeu.
   *  ATTENTION : écrase la partie en cours. À n'appeler qu'après une
   *  confirmation explicite du joueur. */
  async pull (state) {
    const r = await this.fetchRemote();
    if (!r.ok) return r;

    const applied = state.loadJSON(r.data.payload);
    if (!applied) {
      return { ok: false, status: 0, error: 'Sauvegarde distante illisible.', data: r.data };
    }
    this._setRevision(r.data.revision);
    return { ok: true, status: 200, data: r.data, error: null };
  }
}

// ---------------------------------------------------------------------------
//  STOCKAGE LOCAL TOLÉRANT AUX PANNES
// ---------------------------------------------------------------------------
//  localStorage peut être indisponible (navigation privée, quota plein, ou
//  simplement absent quand `core/` tourne sous Node pour les tests). Ces
//  fonctions ne lèvent jamais : au pire, la session n'est pas mémorisée entre
//  deux lancements, ce qui n'empêche pas de jouer.

function safeGet (key) {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null; }
  catch { return null; }
}

function safeSet (key, value) {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(key, value); }
  catch { /* stockage indisponible : sans conséquence sur le jeu */ }
}

function safeRemove (key) {
  try { if (typeof localStorage !== 'undefined') localStorage.removeItem(key); }
  catch { /* idem */ }
}

/** Instance partagée, prête à l'emploi (même esprit que `gameState`). */
export const cloudSave = new CloudSave();

export default cloudSave;
