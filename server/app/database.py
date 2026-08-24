"""
=============================================================================
 database.py — Connexion à la base et session par requête
=============================================================================
 GUIDE
 SQLAlchemy fait le lien entre les classes Python (models.py) et les tables
 SQL. Ce fichier ne contient QUE la plomberie de connexion : les tables
 elles-mêmes sont décrites dans models.py.

 Une SESSION est une conversation avec la base. On en ouvre une par requête
 HTTP et on la referme à la fin (via la dépendance `get_db`) : c'est ce qui
 garantit qu'une requête qui plante ne laisse pas de transaction ouverte.
=============================================================================
"""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings

# `check_same_thread=False` est spécifique à SQLite : par défaut il interdit
# d'utiliser une connexion depuis un autre thread que celui qui l'a créée,
# ce qui casse avec un serveur web (chaque requête peut tomber sur un thread
# différent). Sans effet sur PostgreSQL/MySQL.
_connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}

engine = create_engine(settings.database_url, connect_args=_connect_args)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    """Classe mère de tous les modèles (models.py)."""


def get_db() -> Iterator[Session]:
    """Dépendance FastAPI : fournit une session, la referme quoi qu'il arrive."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Crée les tables manquantes au démarrage.

    Suffisant tant que le schéma ne fait qu'grandir (ajout de tables/colonnes
    nullables). Dès qu'une migration CASSANTE arrivera (renommer ou supprimer
    une colonne), il faudra un vrai outil de migration (Alembic) : cette
    fonction ne sait PAS transformer des données existantes.
    """
    from . import models  # noqa: F401  (import nécessaire pour enregistrer les tables)

    Base.metadata.create_all(bind=engine)
