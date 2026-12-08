---
'@weasel-js/font': patch
---

`_resetFontRegistryForTests` and `_resetFallbackForTests` move `faceGeneration()`, so a cached layout is measured again.

<!-- entry: fix -->
