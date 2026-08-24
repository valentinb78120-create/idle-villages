"""
=============================================================================
 routes/auth.py — Inscription et connexion
=============================================================================
"""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status
from sqlalchemy.exc import IntegrityError

from ..deps import CurrentUser, DbSession
from ..models import User
from ..schemas import LoginRequest, RegisterRequest, TokenResponse
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest, db: DbSession) -> TokenResponse:
    """Crée un compte et connecte immédiatement le joueur."""
    user = User(username=body.username, password_hash=hash_password(body.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        # Deux inscriptions simultanées sur le même identifiant : c'est la
        # contrainte d'unicité de la BASE qui tranche, pas une vérification
        # préalable en Python (qui laisserait une fenêtre entre le test et
        # l'écriture).
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cet identifiant est déjà pris.",
        ) from None

    db.refresh(user)
    return TokenResponse(access_token=create_access_token(user.username), username=user.username)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: DbSession) -> TokenResponse:
    """Connecte un joueur existant."""
    user = db.query(User).filter(User.username == body.username).first()

    # Message identique que le compte n'existe pas ou que le mot de passe
    # soit faux : sinon l'API confirmerait quels identifiants existent, ce
    # qui permet de dresser la liste des comptes à attaquer.
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiant ou mot de passe incorrect.",
        )

    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    return TokenResponse(access_token=create_access_token(user.username), username=user.username)


@router.get("/me", response_model=TokenResponse)
def me(user: CurrentUser) -> TokenResponse:
    """Vérifie qu'un jeton est encore valide et en renvoie un frais.

    Utile au démarrage du jeu : le client sait immédiatement s'il est encore
    connecté, et repart avec un jeton à la durée de vie remise à zéro (sans
    quoi un joueur régulier finirait déconnecté au bout de 30 jours).
    """
    return TokenResponse(access_token=create_access_token(user.username), username=user.username)
