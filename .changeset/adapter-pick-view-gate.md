---
'@weasel-js/core': patch
---

Picking over a bare adapter never reaches a node on a layer the adapter reports hidden. A view's own layer visibility or order is asked after it, not instead of it.

<!-- entry: fix -->
