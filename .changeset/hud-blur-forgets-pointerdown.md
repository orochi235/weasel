---
'@weasel-js/hud': patch
---

A window blur forgets the pointerdown it interrupted, so a later HUD press no pointerdown preceded closes on any release.

<!-- entry: fix -->
