"""
=============================================================================
 config.py — Configuration du backend, lue depuis l'environnement
=============================================================================
 GUIDE
 Toute valeur sensible ou dépendante de la machine vit ICI, jamais en dur
 dans le code. Les valeurs se surchargent par variables d'environnement ou
 par un fichier `.env` posé dans `server/` (voir `.env.example`).

 RÈGLE DE SÉCURITÉ IMPORTANTE
 `secret_key` signe les jetons de connexion : qui la connaît peut se faire
 passer pour n'importe quel joueur. En développement, si elle n'est pas
 fournie, une clé aléatoire est générée à chaque démarrage — c'est
 volontaire : ça évite d'avoir un secret par défaut connu de tous (le
 classique "changeme" qui finit en production). Conséquence assumée : les
 joueurs sont déconnectés à chaque redémarrage tant qu'aucune clé fixe
 n'est définie.
=============================================================================
"""

import secrets

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration de l'application. Chaque champ = une variable d'env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- base de données -----------------------------------------------------
    # SQLite par défaut : zéro installation, un simple fichier. Suffisant pour
    # des milliers de joueurs en lecture/écriture peu fréquente (une sauvegarde
    # toutes les 30 s par joueur). Passer à PostgreSQL revient à changer cette
    # seule URL — SQLAlchemy s'occupe du reste.
    database_url: str = "sqlite:///./idle_villages.db"

    # --- authentification ----------------------------------------------------
    # Clé de signature des jetons. Générée aléatoirement si absente (voir le
    # bloc GUIDE ci-dessus). EN PRODUCTION : la définir explicitement, sinon
    # chaque redéploiement déconnecte tout le monde.
    secret_key: str = secrets.token_urlsafe(48)
    # Algorithme de signature. HS256 = clé symétrique, suffisant tant qu'un
    # seul service émet et vérifie les jetons.
    algorithm: str = "HS256"
    # Durée de vie d'un jeton, en minutes. Long (30 jours) parce qu'un jeu
    # idle mobile est ouvert/fermé sans arrêt : forcer une reconnexion
    # quotidienne serait pénible pour un gain de sécurité faible ici.
    access_token_expire_minutes: int = 60 * 24 * 30

    # --- règles applicatives -------------------------------------------------
    # Longueur minimale d'un mot de passe. En dessous de 8, le hachage ne
    # protège plus de grand-chose face à une attaque par dictionnaire.
    min_password_length: int = 8
    # Taille maximale d'une sauvegarde acceptée, en octets. Garde-fou contre
    # un client qui enverrait n'importe quoi (ou un envoi malveillant destiné
    # à saturer le disque). Une vraie sauvegarde fait quelques dizaines de Ko.
    max_save_bytes: int = 512 * 1024

    # --- CORS ----------------------------------------------------------------
    # Origines autorisées à appeler l'API depuis un navigateur. Par défaut :
    # le serveur de développement Vite. En production, remplacer par le
    # domaine réel du jeu — ne JAMAIS mettre "*" avec des identifiants.
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]


settings = Settings()
