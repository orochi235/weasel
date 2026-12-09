---
'@weasel-js/font': patch
---

`enableMachineFontOutlines` and `disableMachineFontOutlines` act only on families enrolled with `registerCanvasFont`, not on one the `'canvas'` fallback policy enrolled for a document's missing face.

<!-- entry: fix -->
