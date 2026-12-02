---
'@weasel-js/theme': patch
---

`derive` reads an inherited entry at an axis value only a child theme adds as the parent's default, as the runtime does, so `generateTokens` no longer refuses such a child and its own rules over inherited colors keep their values there.

<!-- entry: fix -->
