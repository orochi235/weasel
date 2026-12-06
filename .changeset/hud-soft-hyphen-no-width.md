---
'@weasel-js/hud': patch
---

HUD text measurement gives a soft hyphen no width and kerns across it, as the renderer draws it, so a label that fits is no longer cut with an ellipsis.

<!-- entry: fix -->
