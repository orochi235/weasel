---
'@weasel-js/core': patch
---

Picking over a bare adapter treats a node on a layer its `getLayers` reports `locked: true` as locked, with its subtree, as a scene does; a page on one keeps its own lock only.

<!-- entry: fix -->
