---
"@weasel-js/hud": patch
---

A HUD whose layer the canvas hides, through `layerVisibility` or `layerOrder`, takes no focus and no keys, and gives up the focus it holds.

Tab passes it over, and a press focuses a HUD widget only where the HUD's layer is the one the press goes to.

<!-- entry: fix behavior -->
