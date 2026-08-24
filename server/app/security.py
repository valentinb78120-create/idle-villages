"""
=============================================================================
 security.py — Mots de passe et jetons de connexion
=============================================================================
 GUIDE
 Deux responsabilités, toutes deux critiques :
   1. hacher/vérifier les mots de passe (bcrypt)
   2. émettre/vérifier les jetons JWT qui prouvent qui est connecté

 POURQUOI BCRYPT ET PAS UN HACHAGE CLASSIQUE (SHA256, MD5...) : ces derniers
 sont conçus pour être RAPIDES, ce qui aide l'attaquant (des milliards
 d'essais par seconde sur un GPU). bcrypt est délibérément LENT et intègre
 un "sel" unique par mot de passe, ce qui rend les tables précalculées
 inutilisables. Ne jamais remplacer par un hachage rapide.

 POURQUOI PAS `passlib` (le wrapper habituel) : abandonné depuis 2020, et sa
 dernière version plante avec bcrypt >= 4.1. On appelle donc `bcrypt`
 directement — c'est à peine plus de code et ça supprime une dépendance non
 maintenue sur le composant le plus critique du serveur.
=============================================================================
"""

from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
from jose import JWTError, jwt

from .config import settings

# bcrypt REFUSE (versions récentes) ou TRONQUE (anciennes) au-delà de 72
# octets. On refuse donc explicitement les mots de passe plus longs à
# l'inscription (voir schemas.py), plutôt que de laisser le joueur croire
# que la fin de son mot de passe compte.
BCRYPT_MAX_BYTES = 72


def hash_password(plain: str) -> str:
    """Transforme un mot de passe en empreinte stockable.

    Le sel est généré aléatoirement par `gensalt()` et stocké DANS
    l'empreinte : deux joueurs avec le même mot de passe ont deux empreintes
    différentes, donc casser l'une ne donne rien sur l'autre.
    """
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    """Vérifie un mot de passe face à son empreinte.

    `checkpw` compare en temps constant : le temps de réponse ne dépend pas
    du nombre de caractères corrects, ce qui empêche de deviner un mot de
    passe en chronométrant les réponses.
    """
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        # Empreinte corrompue/illisible en base, ou mot de passe trop long :
        # on refuse proprement, on ne laisse pas remonter une exception (qui
        # ferait un 500 et révélerait l'état interne).
        return False


def create_access_token(subject: str, expires_minutes: int | None = None) -> str:
    """Crée un jeton signé prouvant l'identité du porteur.

    `subject` = identifiant du compte. Le jeton n'est PAS chiffré, seulement
    signé : son contenu est lisible par tous, donc on n'y met jamais rien de
    confidentiel — juste de quoi identifier le joueur et une date d'expiration.
    """
    minutes = expires_minutes if expires_minutes is not None else settings.access_token_expire_minutes
    payload: dict[str, Any] = {
        "sub": subject,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=minutes),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.algorithm)


def decode_access_token(token: str) -> str | None:
    """Vérifie la signature et l'expiration. Renvoie l'identifiant ou None.

    Renvoyer None (plutôt que lever) permet à l'appelant de répondre un 401
    uniforme quelle que soit la raison — signature invalide, jeton expiré,
    contenu malformé. Distinguer ces cas dans la réponse donnerait des
    informations utiles à un attaquant.
    """
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
    except JWTError:
        return None
    subject = payload.get("sub")
    return subject if isinstance(subject, str) else None
