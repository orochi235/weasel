---
'@weasel-js/theme': patch
---

`fromDtcg` defaults a document with no `defaultMode` to one of its own modes when the base theme's default mode is not among them, so a `Light`/`Dark` export shows its own colors at the default selection instead of the base theme's dark ones.

<!-- entry: fix -->
