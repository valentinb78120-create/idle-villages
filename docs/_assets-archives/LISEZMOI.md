# Assets d'interface archivés (hors build)

Ces PNG ont été **générés via PixelLab puis mis de côté**. Ils ne sont plus
dans `public/`, donc ils ne partent plus dans le build — mais ils sont
conservés ici plutôt que supprimés, parce qu'ils ont coûté des générations
PixelLab et que rien ne presse de les détruire.

## Les 13 orphelins du style « pierre & or »

`ui_panel_9slice`, `ui_card_9slice`, `ui_btn_gold_9slice`,
`ui_btn_wood_9slice`, `ui_stone_tile`, `ui_corner_gold`, `ui_panel_frame`,
`ui_card_bg`, `ui_slot_frame`, `ui_slot_gold`, `ui_btn_gold`, `ui_btn_wood`,
`ui_btn_danger`

Générés pour un habillage 9-slice pierre/or, jamais branchés : un changement
de direction artistique (dégradés CSS purs) les a rendus orphelins, et
personne ne l'avait acté — ils sont restés à traîner dans `public/` pendant
plusieurs sessions.

**Examinés visuellement le 2026-08-23, verdict : inexploitables.** Trois
raisons cumulées :
1. **Aucune cohérence entre eux** — palettes, épaisseurs de bordure et
   échelles toutes différentes. Ce n'est pas un jeu d'assets, c'est un sac.
2. **Certains ne sont pas des éléments d'interface** : `ui_slot_frame.png`
   est un PORTRAIT de gobelin, `ui_panel_frame.png` a une bille verte au
   centre.
3. **Aucun n'est réellement 9-slice** malgré son nom : coins et décors sont
   fusionnés dans l'image, donc ils bavent dès qu'on les étire.

S'y ajoute la direction artistique retenue depuis (**sombre & arcane**), à
l'opposé de leur pierre grise / or chaud / bois.

## Les 2 anciennes bannières de fin de combat

`ui_banner_win`, `ui_banner_lose`

Remplacées par `arcane_banner_win.png` / `arcane_banner_lose.png`. Elles
avaient le mot VICTOIRE / DÉFAITE **gravé dans le pixel art** ; les nouvelles
ne servent que de cadre et le mot est du vrai texte HTML posé par-dessus
(net à toute résolution, traduisible, lisible par un lecteur d'écran).

---

**Peut-on tout supprimer ?** Oui, rien dans le code n'y fait référence
(vérifié par grep sur `src/` et `public/`). C'est conservé uniquement au cas
où Valentin voudrait les revoir.
