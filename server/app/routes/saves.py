"""
=============================================================================
 routes/saves.py — Sauvegarde cloud (envoi / récupération)
=============================================================================
 GUIDE
 Trois routes, toutes protégées par jeton :
   GET  /saves/me       récupère la sauvegarde complète
   GET  /saves/me/meta  récupère seulement les métadonnées (léger)
   POST /saves/me       envoie une sauvegarde

 GESTION DES CONFLITS ENTRE APPAREILS
 Le vrai risque d'une sauvegarde cloud n'est pas la perte de données mais
 l'ÉCRASEMENT : le joueur avance sur son téléphone, puis son PC resté ouvert
 envoie sa version périmée et efface la progression. D'où `base_revision` :
 le client annonce la révision qu'il croit détenir, et le serveur refuse
 (409) si elle ne correspond plus. Le client peut alors demander l'arbitrage
 au joueur, puis renvoyer avec `force: true`.
=============================================================================
"""

import json

from fastapi import APIRouter, HTTPException, status

from ..anticheat import validate_save
from ..config import settings
from ..deps import CurrentUser, DbSession
from ..models import Save
from ..schemas import SaveMetaResponse, SavePushRequest, SaveResponse

router = APIRouter(prefix="/saves", tags=["saves"])


def _to_response(save: Save) -> SaveResponse:
    return SaveResponse(
        payload=json.loads(save.payload),
        revision=save.revision,
        save_version=save.save_version,
        level_best=save.level_best,
        ng_plus=save.ng_plus,
        updated_at=save.updated_at,
    )


@router.get("/me", response_model=SaveResponse)
def get_my_save(user: CurrentUser) -> SaveResponse:
    """Récupère la sauvegarde du joueur connecté."""
    if user.save is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aucune sauvegarde cloud pour ce compte.",
        )
    return _to_response(user.save)


@router.get("/me/meta", response_model=SaveMetaResponse)
def get_my_save_meta(user: CurrentUser) -> SaveMetaResponse:
    """Métadonnées seules : permet de savoir s'il faut re-télécharger sans
    transférer tout le JSON (utile en connexion mobile)."""
    if user.save is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aucune sauvegarde cloud pour ce compte.",
        )
    s = user.save
    return SaveMetaResponse(
        revision=s.revision,
        save_version=s.save_version,
        level_best=s.level_best,
        ng_plus=s.ng_plus,
        updated_at=s.updated_at,
    )


@router.post("/me", response_model=SaveResponse)
def push_my_save(body: SavePushRequest, user: CurrentUser, db: DbSession) -> SaveResponse:
    """Envoie une sauvegarde vers le cloud."""
    serialized = json.dumps(body.payload, separators=(",", ":"), ensure_ascii=False)

    # Garde-fou de taille : une vraie sauvegarde fait quelques dizaines de Ko.
    # Vérifié sur la chaîne FINALE (pas sur le dict) : c'est ce qui occupe
    # réellement la base.
    size = len(serialized.encode("utf-8"))
    if size > settings.max_save_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Sauvegarde trop volumineuse ({size} octets, maximum {settings.max_save_bytes}).",
        )

    existing = user.save

    # --- conflit entre appareils --------------------------------------------
    if existing is not None and not body.force:
        if body.base_revision is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Une sauvegarde cloud existe déjà. Récupère-la d'abord (GET /saves/me), "
                    "ou renvoie avec force=true pour l'écraser volontairement."
                ),
            )
        if body.base_revision != existing.revision:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Sauvegarde périmée (révision {body.base_revision}, le serveur est à "
                    f"{existing.revision}). Un autre appareil a sauvegardé entre-temps."
                ),
            )

    # --- plausibilité --------------------------------------------------------
    result = validate_save(
        body.payload,
        previous_level_best=existing.level_best if existing else None,
        previous_ng_plus=existing.ng_plus if existing else None,
    )
    if not result.ok:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Sauvegarde refusée : " + " ".join(result.reasons),
        )

    if existing is None:
        existing = Save(
            user_id=user.id,
            payload=serialized,
            save_version=result.save_version,
            level_best=result.level_best,
            ng_plus=result.ng_plus,
            revision=1,
        )
        db.add(existing)
    else:
        existing.payload = serialized
        existing.save_version = result.save_version
        existing.level_best = result.level_best
        existing.ng_plus = result.ng_plus
        existing.revision += 1

    db.commit()
    db.refresh(existing)
    return _to_response(existing)
