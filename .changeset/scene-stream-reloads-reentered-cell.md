---
'@weasel-js/core': patch
---

A streamed scene loads a cell afresh when the view leaves it and comes back before its load ends, rather than holding it empty.

<!-- entry: fix -->
