"""
=============================================================================
 anticheat.py — Contrôles de plausibilité sur une sauvegarde reçue
=============================================================================
 CE QUE FAIT CE MODULE, ET SURTOUT CE QU'IL NE FAIT PAS

 Il vérifie qu'une sauvegarde est STRUCTURELLEMENT crédible : champs
 attendus présents, valeurs dans des bornes possibles, progression qui ne
 fait pas un bond impossible depuis la dernière fois. C'est une barrière
 contre les modifications naïves (éditer le localStorage à la main), PAS
 une preuve d'honnêteté.

 POURQUOI PAS UNE VRAIE VALIDATION PAR REJEU DU COMBAT
 La roadmap prévoyait de « rejouer le combat côté serveur ». C'est possible
 — `src/core/` tourne en Node sans navigateur, c'est déjà ce que fait
 `tools/simulate.js` — mais PAS depuis ce fichier : réimplémenter le moteur
 de combat en Python voudrait dire maintenir deux moteurs qui doivent donner
 exactement le même résultat au flottant près. Ils divergeraient au premier
 changement d'équilibrage, et un moteur de validation qui diverge REJETTE
 des joueurs honnêtes — pire que pas de validation du tout.

 Le chemin correct, si le rejeu devient nécessaire : ce backend appelle le
 moteur JS existant en sous-processus (`node tools/verify-battle.js` avec la
 graine + la composition d'armée), et compare le résultat annoncé. Un seul
 moteur, une seule source de vérité. Cet outil Node n'existe pas encore.

 Tant qu'il n'existe pas, la vraie protection reste :
   - le serveur ne sert que de stockage, il ne DISTRIBUE pas de récompense
   - un joueur qui triche ne triche que contre lui-même (jeu solo)
 Ça ne deviendra un vrai problème que le jour où il y aura un classement ou
 du compétitif — et ce jour-là, il faudra le rejeu, pas des seuils plus durs.
=============================================================================
"""

from dataclasses import dataclass, field
from typing import Any

# Niveau maximum atteignable dans le jeu (voir src/config/balance.js,
# MAX_LEVEL). Doit rester synchronisé manuellement : une divergence ne
# casserait rien, mais rendrait le contrôle inutile ou trop strict.
MAX_LEVEL = 1000

# Bond de progression maximal toléré entre deux sauvegardes, en niveaux.
# Volontairement TRÈS large : un joueur en mode auto sur une session longue,
# ou qui revient après une absence créditée hors-ligne, progresse vite. Ce
# seuil ne vise que les bonds absurdes (niveau 1 -> 900 en un envoi).
MAX_LEVEL_JUMP = 400

# Routes connues du jeu (src/config/routes.js).
KNOWN_ROUTES = {"cities", "villages", "dungeons"}


@dataclass
class ValidationResult:
    """Résultat d'un contrôle. `ok=False` => la sauvegarde est refusée."""

    ok: bool
    reasons: list[str] = field(default_factory=list)
    # Valeurs extraites du payload, réutilisées par la route pour remplir les
    # colonnes de la table (évite de re-parcourir le JSON deux fois).
    level_best: int = 1
    ng_plus: int = 0
    save_version: int = 1


def _as_int(value: Any, default: int = 0) -> int:
    """Convertit en entier sans jamais lever : un client peut envoyer
    n'importe quoi, y compris `null`, une chaîne ou un flottant."""
    try:
        if isinstance(value, bool):  # bool est un int en Python : cas à écarter
            return default
        return int(value)
    except (TypeError, ValueError):
        return default


def extract_progress(payload: dict[str, Any]) -> tuple[int, int, int]:
    """Extrait (meilleur niveau, NG+, version de sauvegarde) du payload.

    Tolérant par construction : un champ manquant vaut sa valeur par défaut
    plutôt que de faire échouer la sauvegarde. Le but ici est de RÉSUMER,
    pas de valider (c'est le rôle de `validate_save`).
    """
    routes = payload.get("routes")
    best = 1
    if isinstance(routes, dict):
        for name, data in routes.items():
            if name not in KNOWN_ROUTES or not isinstance(data, dict):
                continue
            best = max(best, _as_int(data.get("best"), 1))
    return best, _as_int(payload.get("ngPlus"), 0), _as_int(payload.get("version"), 1)


def validate_save(
    payload: dict[str, Any],
    previous_level_best: int | None = None,
    previous_ng_plus: int | None = None,
) -> ValidationResult:
    """Contrôle de plausibilité d'une sauvegarde.

    @param payload             le JSON envoyé par le client
    @param previous_level_best meilleur niveau de la sauvegarde déjà stockée
                               (None au premier envoi)
    @param previous_ng_plus    NG+ de la sauvegarde déjà stockée
    """
    reasons: list[str] = []

    # --- 1) structure minimale ---------------------------------------------
    # Ces trois champs sont écrits par GameState.toJSON() depuis la V1 : leur
    # absence signifie que ce n'est pas une sauvegarde du jeu.
    for required in ("version", "resources", "routes"):
        if required not in payload:
            reasons.append(f"Champ obligatoire manquant : {required}.")

    level_best, ng_plus, save_version = extract_progress(payload)

    # --- 2) bornes absolues -------------------------------------------------
    if level_best < 1 or level_best > MAX_LEVEL:
        reasons.append(f"Niveau hors bornes : {level_best} (attendu 1..{MAX_LEVEL}).")
    if ng_plus < 0:
        reasons.append(f"NG+ négatif : {ng_plus}.")

    routes = payload.get("routes")
    if routes is not None and not isinstance(routes, dict):
        reasons.append("Le champ `routes` doit être un objet.")
    elif isinstance(routes, dict):
        unknown = set(routes) - KNOWN_ROUTES
        if unknown:
            reasons.append(f"Route(s) inconnue(s) : {', '.join(sorted(unknown))}.")

    # --- 3) cohérence avec la sauvegarde précédente -------------------------
    # La progression ne doit jamais RECULER ni faire un bond absurde. Un
    # recul est le symptôme classique d'un envoi périmé (vieil appareil), un
    # bond celui d'une valeur éditée à la main.
    if previous_ng_plus is not None and ng_plus < previous_ng_plus:
        reasons.append(f"NG+ en recul : {ng_plus} < {previous_ng_plus}.")

    if previous_level_best is not None and previous_ng_plus is not None:
        # Un NG+ remet la progression à zéro : le recul de niveau est alors
        # normal et attendu, on ne compare donc les niveaux qu'à NG+ égal.
        if ng_plus == previous_ng_plus:
            if level_best < previous_level_best:
                reasons.append(
                    f"Progression en recul : niveau {level_best} < {previous_level_best} "
                    "(sauvegarde probablement périmée)."
                )
            elif level_best - previous_level_best > MAX_LEVEL_JUMP:
                reasons.append(
                    f"Bond de progression invraisemblable : +{level_best - previous_level_best} niveaux "
                    f"(maximum toléré : {MAX_LEVEL_JUMP})."
                )

    return ValidationResult(
        ok=not reasons,
        reasons=reasons,
        level_best=max(1, min(level_best, MAX_LEVEL)),
        ng_plus=max(0, ng_plus),
        save_version=save_version,
    )
