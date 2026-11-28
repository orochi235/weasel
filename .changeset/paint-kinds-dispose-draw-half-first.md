---
'@weasel-js/paint-kinds': patch
---

Removing a paint kind takes its renderer half off before `paintKindRegistry`'s subscribers hear of it, so they read the kind as gone from both.

<!-- entry: fix -->
