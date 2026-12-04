---
'@weasel-js/theme': patch
---

Theme prefs edit a color token as CSS text when a hex cannot hold its value, such as a wide-gamut `oklch()`.

Taking such a token off auto no longer pins a clipped hex.

<!-- entry: fix -->
