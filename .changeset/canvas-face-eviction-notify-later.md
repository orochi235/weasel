---
'@weasel-js/font': patch
---

`subscribeGlyphReady` hears about a canvas face dropped past the face cap once the code that dropped it returns, so a font picker rendering a new family no longer updates other mounted components while React renders it.

<!-- entry: fix -->
