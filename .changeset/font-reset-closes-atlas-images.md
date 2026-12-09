---
'@weasel-js/font': patch
---

`_resetFontRegistryForTests` closes the atlas images of the faces it drops, freeing their decoded pixels at once.

<!-- entry: fix -->
