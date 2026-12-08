---
'@weasel-js/font': patch
---

`_resetFontRegistryForTests` and `_resetFallbackForTests` move `faceGeneration()`, so a layout cached before a reset is measured again in the faces left.

<!-- entry: fix -->
