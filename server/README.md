# Backend Idle Villages — comptes + sauvegarde cloud

API FastAPI qui ajoute au jeu : **comptes joueurs**, **sauvegarde cloud** et
des **contrôles de plausibilité** sur les sauvegardes reçues.

> **Le jeu reste entièrement jouable sans ce serveur.** La sauvegarde locale
> (`localStorage`) demeure la référence ; le cloud sert à transporter une
> partie d'un appareil à l'autre. Backend éteint = le jeu tourne normalement.

---

## Démarrer

```bash
cd server
py -m pip install -r requirements.txt
py -m uvicorn app.main:app --reload
```

Le serveur écoute sur `http://127.0.0.1:8000`.
Documentation interactive (générée automatiquement, permet d'essayer les
routes à la main) : **http://127.0.0.1:8000/docs**

Pour la configuration (clé secrète, base de données, CORS) : copier
`.env.example` en `.env` et ajuster. Sans `.env`, les valeurs par défaut de
`app/config.py` s'appliquent — suffisant pour développer.

## Tester

```bash
cd server
py test_api.py
```

37 vérifications de bout en bout : inscription, connexion, accès protégés,
sauvegarde, conflits entre appareils, anti-triche, isolation entre comptes.
Utilise une base temporaire — ne touche jamais la base de développement.

---

## Les routes

| Méthode | Route | Jeton requis | Rôle |
|---|---|:---:|---|
| `GET`  | `/health`        | non | Le serveur est-il joignable ? |
| `POST` | `/auth/register` | non | Créer un compte (renvoie un jeton) |
| `POST` | `/auth/login`    | non | Se connecter (renvoie un jeton) |
| `GET`  | `/auth/me`       | oui | Vérifier/renouveler son jeton |
| `GET`  | `/saves/me`      | oui | Récupérer sa sauvegarde |
| `GET`  | `/saves/me/meta` | oui | Métadonnées seules (léger) |
| `POST` | `/saves/me`      | oui | Envoyer sa sauvegarde |

Le jeton se transmet dans l'en-tête `Authorization: Bearer <jeton>`.

---

## Côté jeu

Le client est dans [`src/core/CloudSave.js`](../src/core/CloudSave.js) et
s'utilise ainsi :

```js
import { cloudSave } from './core/CloudSave.js';
import { gameState } from './core/GameState.js';

// Au démarrage : le serveur est-il là, et suis-je encore connecté ?
if (await cloudSave.health()) {
  await cloudSave.refresh();          // jeton expiré => déconnexion silencieuse
}

// Créer un compte / se connecter (aucune de ces fonctions ne lève)
const r = await cloudSave.login('valentin', 'motdepasse123');
if (!r.ok) console.log(r.error);      // message prêt à afficher

// Envoyer sa partie
const push = await cloudSave.push(gameState);
if (push.conflict) {
  // Un AUTRE appareil a sauvegardé entre-temps. Demander au joueur quelle
  // version garder, puis :
  //   await cloudSave.push(gameState, { force: true });   // garder la locale
  //   await cloudSave.pull(gameState);                    // prendre la distante
}
```

**Aucune fonction de `CloudSave` ne lève d'exception** : elles renvoient
toutes `{ ok, status, error }`. Une panne réseau se traite donc exactement
comme une erreur métier, sans `try/catch` partout.

> ⚠️ `CloudSave.js` **n'est pas encore branché à l'interface** : il n'y a pas
> d'écran de connexion dans le jeu. Le module est testé et prêt, mais aucun
> bouton ne l'appelle pour l'instant.

---

## Choix d'architecture à connaître

**La sauvegarde est stockée en bloc** (une colonne de texte JSON), pas éclatée
en colonnes SQL. Le format de sauvegarde du jeu change à chaque ajout de
fonctionnalité : l'éclater imposerait une migration SQL à chaque changement de
gameplay et un schéma maintenu en double (JS + SQL), avec dérive garantie. Le
jeu reste l'unique propriétaire de son format ; le serveur ne fait que le
stocker. Seules `level_best` et `ng_plus` sont extraites à côté, pour
l'anti-triche — jamais comme source de vérité.

**Les conflits entre appareils sont détectés, pas résolus automatiquement.**
Chaque sauvegarde porte un numéro de révision. Un envoi basé sur une révision
périmée est refusé (409) au lieu d'écraser : c'est au joueur de trancher.
Le vrai risque d'une sauvegarde cloud n'est pas la perte de données mais
l'écrasement silencieux d'une progression par un appareil resté ouvert.

**L'anti-triche vérifie la plausibilité, pas l'honnêteté.** Voir l'en-tête de
[`app/anticheat.py`](app/anticheat.py) : il attrape les modifications naïves
(valeurs éditées à la main), pas un tricheur déterminé. Le vrai rejeu de
combat côté serveur reste possible — `src/core/` tourne déjà en Node sans
navigateur, c'est ce que fait `tools/simulate.js` — mais **surtout pas en
réimplémentant le moteur en Python** : deux moteurs devant donner le même
résultat au flottant près divergeraient au premier changement d'équilibrage,
et un validateur qui diverge rejette des joueurs honnêtes. Le chemin correct
serait d'appeler le moteur JS existant en sous-processus. Tant qu'il n'y a ni
classement ni compétitif, un tricheur ne triche que contre lui-même.

**Les mots de passe utilisent `bcrypt` directement**, pas `passlib` (abandonné
depuis 2020, et cassé avec les versions récentes de bcrypt). Voir l'en-tête de
[`app/security.py`](app/security.py).

---

## Avant une mise en production

Ce backend est prêt pour du développement local. Pour un vrai déploiement :

- [ ] **Définir `SECRET_KEY`** dans `.env` (sinon les joueurs sont
      déconnectés à chaque redémarrage).
- [ ] **Restreindre `CORS_ORIGINS`** au domaine réel du jeu.
- [ ] **HTTPS obligatoire** : les jetons circulent en clair sinon.
- [ ] **Limiter le débit** (rate limiting) sur `/auth/login` et
      `/auth/register` — rien n'empêche aujourd'hui d'essayer des milliers de
      mots de passe. C'est le manque le plus important de cette version.
- [ ] **Sauvegardes de la base** (le fichier SQLite, ou PostgreSQL).
- [ ] **Migrations** : `init_db()` ne sait que créer des tables manquantes,
      pas transformer des données existantes. Prévoir Alembic dès le premier
      changement cassant du schéma.
- [ ] Envisager PostgreSQL si le nombre de joueurs grandit (changer la seule
      variable `DATABASE_URL`).
