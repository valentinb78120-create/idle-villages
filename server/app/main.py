"""
=============================================================================
 main.py — Point d'entrée du backend Idle Villages
=============================================================================
 LANCEMENT
   cd server
   py -m pip install -r requirements.txt      (une seule fois)
   py -m uvicorn app.main:app --reload

 Documentation interactive une fois lancé : http://127.0.0.1:8000/docs
 (générée automatiquement par FastAPI depuis les schémas — pratique pour
 essayer les routes à la main sans écrire de client.)

 CE QUE FAIT CE BACKEND
   - comptes joueurs (inscription / connexion)
   - sauvegarde cloud (une par compte), avec détection de conflit multi-appareils
   - contrôles de plausibilité sur les sauvegardes reçues (voir anticheat.py
     pour ce que ça couvre… et ce que ça ne couvre pas)

 CE QU'IL NE FAIT PAS
   Le jeu reste 100% jouable sans lui : la sauvegarde locale (localStorage)
   demeure la référence, le cloud est une COUCHE EN PLUS. Un backend
   injoignable ne doit jamais empêcher de jouer — c'est ce qui a guidé le
   découpage côté client (src/core/CloudSave.js).
=============================================================================
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import init_db
from .routes import auth, saves
from .schemas import MessageResponse

app = FastAPI(
    title="Idle Villages — API",
    description="Comptes joueurs et sauvegarde cloud pour le jeu Idle Villages.",
    version="1.0.0",
)

# Le jeu tourne dans un navigateur sur une autre origine (Vite en 5173, ce
# serveur en 8000) : sans CORS, le navigateur bloque toutes les requêtes.
# La liste des origines autorisées est dans config.py — ne jamais mettre "*"
# ici, ça autoriserait n'importe quel site à appeler l'API au nom du joueur.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(saves.router)


@app.on_event("startup")
def _startup() -> None:
    """Crée les tables manquantes au démarrage (voir database.init_db)."""
    init_db()


@app.get("/health", response_model=MessageResponse, tags=["système"])
def health() -> MessageResponse:
    """Route de vie : sert au client à savoir si le cloud est joignable
    avant de proposer la connexion, et à un superviseur à détecter une
    panne."""
    return MessageResponse(detail="ok")
