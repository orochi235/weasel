---
'@weasel-js/core': patch
---

Deleting a node through an adapter whose nodes store no `parent` captures its subtree once, parent first, so undo puts the children back under it in order.

<!-- entry: fix -->
