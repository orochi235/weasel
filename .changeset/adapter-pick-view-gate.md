---
'@weasel-js/core': patch
---

Picking over a bare adapter no longer reaches a node on a layer the adapter reports hidden when the view has its own layer visibility or order; the view's answer is asked after the adapter's.

<!-- entry: fix -->
