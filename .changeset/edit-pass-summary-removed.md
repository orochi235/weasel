---
'@weasel-js/core': patch
---

An edit pass no longer hears a node in `added`, `posed`, `reparented`, or `dataChanged` once the same edit removed it, and a node the edit both added and removed is in none of its lists.

<!-- entry: fix -->
