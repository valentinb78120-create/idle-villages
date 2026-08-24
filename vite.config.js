import { defineConfig } from 'vite';

/* =============================================================================
 *  vite.config.js — Configuration de build
 * =============================================================================
 *  base: './'  => chemins RELATIFS dans le build.
 *  C'est indispensable pour Capacitor : l'app mobile charge les fichiers depuis
 *  le système de fichiers local (file://), où un chemin absolu "/assets/..."
 *  ne résout rien. Ne pas changer si tu veux publier sur les stores.
 * ========================================================================== */
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    // Phaser fait ~1.3 Mo minifié : c'est normal pour un moteur de jeu complet,
    // on relève donc le seuil d'avertissement plutôt que de découper le bundle
    // (le code-splitting n'apporterait rien : tout est nécessaire au démarrage).
    chunkSizeWarningLimit: 1600,
    // Sourcemaps désactivées en prod : build plus léger pour le .apk.
    sourcemap: false,
  },
  server: {
    port: 5173,
    // host: true => écoute sur toutes les interfaces réseau (pas juste localhost),
    // ce qui permet de charger le jeu depuis un téléphone sur le même WiFi via
    // l'adresse IP locale du PC (ex: http://192.168.1.27:5173). Sans ça, seul
    // le PC lui-même peut se connecter. Voir START.bat pour l'IP affichée.
    host: true,
  },
});
