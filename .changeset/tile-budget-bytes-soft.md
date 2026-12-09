---
'@weasel-js/core': patch
---

`TileBudgetOptions.bytes` documents its bound as soft: each tiled layer keeps its floor tiles and those on screen past its part, so a budget too small for them is exceeded rather than leaving the screen blank.

<!-- entry: fix -->
