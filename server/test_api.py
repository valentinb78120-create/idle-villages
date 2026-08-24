"""
=============================================================================
 test_api.py — Test de bout en bout de l'API
=============================================================================
 LANCEMENT :  cd server && py test_api.py

 Volontairement écrit sans pytest : un simple script exécutable, pour rester
 lançable par n'importe qui (et n'importe quelle IA) sans installer d'outil
 supplémentaire — même esprit que `tools/simulate.js` côté jeu.

 Utilise TestClient de FastAPI : les requêtes traversent réellement toute la
 pile (validation, authentification, base) sans avoir à démarrer un serveur
 ni ouvrir un port. La base est un fichier temporaire, supprimé à la fin :
 le test ne touche jamais la vraie base de développement.
=============================================================================
"""

import os
import tempfile

# IMPORTANT : la base doit être configurée AVANT d'importer l'application,
# car `database.py` crée le moteur SQLAlchemy au moment de l'import.
_tmp_db = os.path.join(tempfile.gettempdir(), "idle_villages_test.db")
if os.path.exists(_tmp_db):
    os.remove(_tmp_db)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db}"
os.environ["SECRET_KEY"] = "cle-de-test-uniquement-jamais-en-production"

from fastapi.testclient import TestClient  # noqa: E402

from app.database import init_db  # noqa: E402
from app.main import app  # noqa: E402

init_db()
client = TestClient(app)

_passed = 0
_failed = 0


def check(label: str, condition: bool, extra: str = "") -> None:
    global _passed, _failed
    if condition:
        _passed += 1
        print(f"  OK   {label}")
    else:
        _failed += 1
        print(f"  ECHEC {label} {extra}")


def sample_save(level_best: int = 12, ng_plus: int = 0) -> dict:
    """Sauvegarde minimale mais réaliste (mêmes champs que GameState.toJSON)."""
    return {
        "version": 1,
        "resources": {
            "gold": {"m": 1.5, "e": 6},
            "gear": {"m": 2.0, "e": 4},
            "villagers": {"m": 1.0, "e": 3},
            "heroSouls": 250,
            "gems": 50,
            "xp": {"m": 3.2, "e": 5},
        },
        "routes": {
            "cities": {"level": level_best, "best": level_best, "blocked": False, "clears": 20},
            "villages": {"level": 5, "best": 5, "blocked": False, "clears": 4},
            "dungeons": {"level": 3, "best": 3, "blocked": False, "clears": 2},
        },
        "activeRoute": "cities",
        "troops": {"goblin": {"level": 20, "stars": 2, "shards": 3}},
        "heroes": {"gragnok": {"level": 15, "constellation": 1, "shards": 4}},
        "activeHero": "gragnok",
        "ngPlus": ng_plus,
    }


print("\n=== 1) Route de vie ===")
r = client.get("/health")
check("GET /health repond 200", r.status_code == 200, r.text)

print("\n=== 2) Inscription ===")
r = client.post("/auth/register", json={"username": "valentin", "password": "motdepasse123"})
check("inscription acceptee", r.status_code == 201, r.text)
token = r.json().get("access_token", "")
check("un jeton est renvoye", bool(token))
auth = {"Authorization": f"Bearer {token}"}

r = client.post("/auth/register", json={"username": "valentin", "password": "autremotdepasse"})
check("identifiant deja pris -> 409", r.status_code == 409, r.text)

r = client.post("/auth/register", json={"username": "ab", "password": "motdepasse123"})
check("identifiant trop court refuse", r.status_code == 422)

r = client.post("/auth/register", json={"username": "bob", "password": "court"})
check("mot de passe trop court refuse", r.status_code == 422)

r = client.post("/auth/register", json={"username": "bob!!", "password": "motdepasse123"})
check("identifiant a caracteres interdits refuse", r.status_code == 422)

print("\n=== 3) Connexion ===")
r = client.post("/auth/login", json={"username": "valentin", "password": "motdepasse123"})
check("connexion valide", r.status_code == 200, r.text)

r = client.post("/auth/login", json={"username": "valentin", "password": "mauvais"})
check("mauvais mot de passe -> 401", r.status_code == 401)

r = client.post("/auth/login", json={"username": "inconnu", "password": "motdepasse123"})
check("compte inconnu -> 401", r.status_code == 401)
check(
    "message identique compte inconnu / mauvais mdp (pas de fuite)",
    r.json().get("detail") == "Identifiant ou mot de passe incorrect.",
)

print("\n=== 4) Acces protege ===")
r = client.get("/saves/me")
check("sans jeton -> 401", r.status_code == 401)

r = client.get("/saves/me", headers={"Authorization": "Bearer faux.jeton.invalide"})
check("jeton invalide -> 401", r.status_code == 401)

r = client.get("/auth/me", headers=auth)
check("GET /auth/me avec jeton valide", r.status_code == 200, r.text)

print("\n=== 5) Sauvegarde cloud ===")
r = client.get("/saves/me", headers=auth)
check("aucune sauvegarde au depart -> 404", r.status_code == 404)

r = client.post("/saves/me", headers=auth, json={"payload": sample_save(12)})
check("premier envoi accepte", r.status_code == 200, r.text)
check("revision = 1", r.json().get("revision") == 1)
check("niveau extrait du payload", r.json().get("level_best") == 12, r.text)

r = client.get("/saves/me", headers=auth)
check("recuperation de la sauvegarde", r.status_code == 200)
check("payload identique a l'envoi", r.json()["payload"]["routes"]["cities"]["best"] == 12)
check("monnaie xp bien conservee", "xp" in r.json()["payload"]["resources"])

r = client.get("/saves/me/meta", headers=auth)
check("metadonnees seules", r.status_code == 200 and "revision" in r.json())

print("\n=== 6) Conflit entre appareils ===")
r = client.post("/saves/me", headers=auth, json={"payload": sample_save(20)})
check("envoi sans base_revision alors qu'une save existe -> 409", r.status_code == 409, r.text)

r = client.post("/saves/me", headers=auth, json={"payload": sample_save(20), "base_revision": 99})
check("base_revision perimee -> 409", r.status_code == 409)

r = client.post("/saves/me", headers=auth, json={"payload": sample_save(20), "base_revision": 1})
check("base_revision correcte -> accepte", r.status_code == 200, r.text)
check("revision incrementee", r.json().get("revision") == 2)

r = client.post("/saves/me", headers=auth, json={"payload": sample_save(25), "force": True})
check("force=true passe outre le conflit", r.status_code == 200, r.text)

print("\n=== 7) Anti-triche (plausibilite) ===")
r = client.post("/saves/me", headers=auth, json={"payload": {"version": 1}, "force": True})
check("champs obligatoires manquants -> 422", r.status_code == 422, r.text)

r = client.post("/saves/me", headers=auth, json={"payload": sample_save(999999), "force": True})
check("niveau hors bornes -> 422", r.status_code == 422)

r = client.post("/saves/me", headers=auth, json={"payload": sample_save(5), "force": True})
check("progression en recul -> 422", r.status_code == 422, r.text)

r = client.post("/saves/me", headers=auth, json={"payload": sample_save(900), "force": True})
check("bond de progression absurde -> 422", r.status_code == 422)

bad_route = sample_save(30)
bad_route["routes"]["triche"] = {"level": 999, "best": 999}
r = client.post("/saves/me", headers=auth, json={"payload": bad_route, "force": True})
check("route inconnue -> 422", r.status_code == 422)

r = client.post("/saves/me", headers=auth, json={"payload": sample_save(30), "force": True})
check("progression normale acceptee", r.status_code == 200, r.text)

# NG+ : la progression a le droit de reculer quand le joueur passe en NG+.
r = client.post(
    "/saves/me", headers=auth, json={"payload": sample_save(2, ng_plus=1), "force": True}
)
check("recul de niveau autorise si NG+ augmente", r.status_code == 200, r.text)

r = client.post(
    "/saves/me", headers=auth, json={"payload": sample_save(5, ng_plus=0), "force": True}
)
check("NG+ en recul -> 422", r.status_code == 422)

print("\n=== 8) Garde-fou de taille ===")
huge = sample_save(10, ng_plus=1)
huge["junk"] = "x" * (600 * 1024)
r = client.post("/saves/me", headers=auth, json={"payload": huge, "force": True})
check("sauvegarde trop volumineuse -> 413", r.status_code == 413, r.text)

print("\n=== 9) Isolation entre comptes ===")
r = client.post("/auth/register", json={"username": "autre-joueur", "password": "motdepasse123"})
other = {"Authorization": f"Bearer {r.json()['access_token']}"}
r = client.get("/saves/me", headers=other)
check("un autre compte ne voit pas la sauvegarde du premier", r.status_code == 404, r.text)

print(f"\n{'=' * 60}")
print(f"  {_passed} test(s) OK, {_failed} echec(s)")
print(f"{'=' * 60}\n")

client.close()
if os.path.exists(_tmp_db):
    try:
        os.remove(_tmp_db)
    except OSError:
        pass  # fichier encore verrouillé sous Windows : sans conséquence

raise SystemExit(1 if _failed else 0)
