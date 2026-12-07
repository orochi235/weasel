---
'@weasel-js/text': patch
---

`textClusters` keeps a right-to-left cluster's tracking in its own advance when a mark closes the cluster. It no longer shortens the cluster before it.

<!-- entry: fix -->
