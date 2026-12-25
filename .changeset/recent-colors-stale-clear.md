---
'@weasel-js/ui': patch
---

Clearing a recent-colors store, or recording a color into one, writes storage even when the store had not yet read another store's write

<!-- entry: fix -->
