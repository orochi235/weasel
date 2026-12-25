---
'@weasel-js/ui-input': patch
---

A whole-value `Edit`'s `cancel(undefined)` puts back `undefined`, as `commit(undefined)` keeps it; `cancel()` with no argument still puts back where the edit began.

<!-- entry: fix -->
