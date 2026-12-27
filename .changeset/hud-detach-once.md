---
"@weasel-js/hud": patch
---

Calling the function `attachHud` returns a second time does nothing, so it cannot detach the HUD from a canvas it was attached to since.

<!-- entry: fix -->
