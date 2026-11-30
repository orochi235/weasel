---
'@weasel-js/theme': patch
---

`fromDtcg` defaults to one of the document's own modes when the base theme's default mode is not among them. A `Light`/`Dark` export with no `defaultMode` shows its own colors at the default selection.

<!-- entry: fix -->
