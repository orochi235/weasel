---
'@weasel-js/text': patch
---

`textClusters` opens each cluster's slot at the pen of its first glyph in visual order, so a right-to-left cluster with a mark under negative tracking keeps its own tracking and no longer shortens the cluster before it.

<!-- entry: fix -->
