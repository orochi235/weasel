---
"@weasel-js/core": patch
---

A `scene.batch` nested inside another whose function throws takes back its own writes, so a caller that catches the throw carries on from where the inner batch began.

<!-- entry: fix -->
