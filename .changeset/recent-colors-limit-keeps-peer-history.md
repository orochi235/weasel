---
'@weasel-js/ui': patch
---

A recent-colors store with a small `limit` no longer shortens the history a store with a larger limit keeps on the same key

`limit` bounds what `get()` answers; storage keeps as many colors as the largest limit on that key asked for.

<!-- entry: fix behavior -->
