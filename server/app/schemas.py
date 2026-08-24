"""
=============================================================================
 schemas.py — Formes des données échangées avec le client (validation)
=============================================================================
 GUIDE
 Ces classes Pydantic décrivent ce que l'API ACCEPTE et ce qu'elle RENVOIE.
 FastAPI s'en sert pour valider automatiquement chaque requête : un corps
 malformé est rejeté avec un 422 avant même d'atteindre le code métier.

 Règle : ne jamais faire confiance au client. Toute contrainte (longueur,
 caractères autorisés, taille max) se déclare ici.
=============================================================================
"""

import re
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, field_validator

from .config import settings
from .security import BCRYPT_MAX_BYTES

# Identifiants volontairement restreints : lettres, chiffres, tiret,
# souligné. Évite les caractères invisibles ou ambigus (espaces en fin,
# homoglyphes) qui permettraient de créer un compte visuellement identique
# à celui d'un autre joueur.
_USERNAME_RE = re.compile(r"^[A-Za-z0-9_-]{3,32}$")


class RegisterRequest(BaseModel):
    """Création de compte."""

    username: str
    password: str

    @field_validator("username")
    @classmethod
    def _check_username(cls, v: str) -> str:
        v = v.strip()
        if not _USERNAME_RE.match(v):
            raise ValueError(
                "Identifiant invalide : 3 à 32 caractères, lettres/chiffres/tiret/souligné uniquement."
            )
        return v

    @field_validator("password")
    @classmethod
    def _check_password(cls, v: str) -> str:
        if len(v) < settings.min_password_length:
            raise ValueError(f"Mot de passe trop court ({settings.min_password_length} caractères minimum).")
        # bcrypt ignore silencieusement ce qui dépasse 72 OCTETS (et non 72
        # caractères : un accent en compte 2). On refuse explicitement plutôt
        # que de laisser le joueur croire que sa fin de mot de passe compte.
        if len(v.encode("utf-8")) > BCRYPT_MAX_BYTES:
            raise ValueError(f"Mot de passe trop long ({BCRYPT_MAX_BYTES} octets maximum).")
        return v


class LoginRequest(BaseModel):
    """Connexion."""

    username: str
    password: str


class TokenResponse(BaseModel):
    """Jeton renvoyé après inscription ou connexion."""

    access_token: str
    token_type: str = "bearer"
    username: str


class SavePushRequest(BaseModel):
    """Envoi d'une sauvegarde vers le cloud."""

    # Le JSON de GameState.toJSON(), tel quel (voir models.py pour le pourquoi).
    payload: dict[str, Any]
    # Révision que le client croit détenir. Le serveur refuse l'envoi si elle
    # est périmée — c'est ce qui empêche un vieil appareil d'écraser une
    # partie plus avancée faite ailleurs. `None` = premier envoi.
    base_revision: int | None = Field(
        default=None,
        description="Révision connue du client. Omettre au tout premier envoi.",
    )
    # Permet de passer outre le conflit ci-dessus, quand le joueur a
    # explicitement choisi quelle version garder.
    force: bool = False


class SaveResponse(BaseModel):
    """Sauvegarde renvoyée par le serveur."""

    payload: dict[str, Any]
    revision: int
    save_version: int
    level_best: int
    ng_plus: int
    updated_at: datetime


class SaveMetaResponse(BaseModel):
    """Métadonnées seules : permet au client de savoir s'il doit re-télécharger
    la sauvegarde sans transférer tout le JSON."""

    revision: int
    save_version: int
    level_best: int
    ng_plus: int
    updated_at: datetime


class MessageResponse(BaseModel):
    """Réponse générique."""

    detail: str
