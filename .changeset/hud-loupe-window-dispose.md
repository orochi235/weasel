---
"@weasel-js/hud": patch
---

Disposing a loupe's `window`, or removing it from its HUD, disposes the loupe at once, even while the HUD is bound to no canvas.

<!-- entry: fix -->
