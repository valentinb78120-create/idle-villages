"""
=============================================================================
 models.py — Tables de la base de données
=============================================================================
 GUIDE
 Deux tables seulement, volontairement :
   users — un compte joueur (identifiant + mot de passe HACHÉ)
   saves — la sauvegarde de ce joueur (le JSON produit par GameState.toJSON)

 POURQUOI LA SAUVEGARDE EST STOCKÉE EN BLOC (une colonne de texte JSON) et
 pas éclatée en colonnes SQL : le format de sauvegarde du jeu bouge à chaque
 ajout de fonctionnalité (une monnaie, un système d'étoiles...). L'éclater
 en colonnes obligerait à une migration SQL à CHAQUE changement de gameplay,
 et à maintenir le schéma en double (JS + SQL) avec dérive garantie. Le jeu
 reste l'unique propriétaire du format ; le serveur ne fait que le stocker
 et le rendre. Les seules colonnes extraites à côté (`level_best`, `ng_plus`)
 le sont pour l'anti-triche et un futur classement, jamais comme source de
 vérité.
=============================================================================
"""

from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def _utcnow() -> datetime:
    """Horodatage en UTC. Toujours stocker en UTC, jamais en heure locale :
    sinon un serveur qui change de fuseau (ou passe à l'heure d'été) rend les
    comparaisons de dates fausses."""
    return datetime.now(timezone.utc)


class User(Base):
    """Un compte joueur."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # Identifiant de connexion. `unique` + `index` : la contrainte d'unicité
    # est posée par la BASE, pas seulement vérifiée par le code — c'est ce qui
    # évite deux comptes identiques créés par deux requêtes simultanées.
    username: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    # JAMAIS le mot de passe en clair : uniquement son empreinte bcrypt.
    # Même en cas de fuite de la base, les mots de passe restent inutilisables.
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    save: Mapped["Save | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )


class Save(Base):
    """La sauvegarde cloud d'un joueur (une seule par compte)."""

    __tablename__ = "saves"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )

    # Le JSON complet de GameState.toJSON(), stocké tel quel (voir GUIDE).
    payload: Mapped[str] = mapped_column(Text, nullable=False)

    # Version du format de sauvegarde du JEU (GameConfig.save.version), pas
    # celle de l'API : permet de refuser/migrer une sauvegarde trop ancienne.
    save_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    # Copies extraites du payload pour l'anti-triche et un futur classement.
    # NE JAMAIS s'en servir comme source de vérité : le payload fait foi.
    level_best: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    ng_plus: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # Compteur incrémenté à chaque envoi accepté. Sert à détecter un conflit
    # entre deux appareils (voir routes/saves.py) : le client renvoie la
    # révision qu'il croit avoir, le serveur refuse si elle est périmée.
    revision: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=func.now()
    )

    user: Mapped[User] = relationship(back_populates="save")
