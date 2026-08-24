"""
=============================================================================
 deps.py — Dépendances partagées entre les routes
=============================================================================
 GUIDE
 `get_current_user` est la brique qui protège les routes privées : il suffit
 de la déclarer en paramètre d'une route pour que FastAPI exige un jeton
 valide et fournisse le joueur correspondant.

 Toutes les erreurs d'authentification renvoient le MÊME 401 sans préciser
 la cause (jeton absent / invalide / expiré / compte supprimé) : détailler
 renseignerait un attaquant sur ce qu'il doit corriger.
=============================================================================
"""

from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .database import get_db
from .models import User
from .security import decode_access_token

# auto_error=False : on gère nous-mêmes l'absence d'en-tête, pour renvoyer
# exactement le même message que pour un jeton invalide.
_bearer = HTTPBearer(auto_error=False)

_UNAUTHORIZED = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Authentification requise ou invalide.",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """Renvoie le joueur connecté, ou lève un 401."""
    if credentials is None or not credentials.credentials:
        raise _UNAUTHORIZED

    username = decode_access_token(credentials.credentials)
    if username is None:
        raise _UNAUTHORIZED

    user = db.query(User).filter(User.username == username).first()
    if user is None:
        # Jeton signé valide mais compte disparu (supprimé entre-temps).
        raise _UNAUTHORIZED

    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
DbSession = Annotated[Session, Depends(get_db)]
