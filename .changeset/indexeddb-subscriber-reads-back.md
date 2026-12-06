---
'@weasel-js/storage': patch
---

An IndexedDB adapter's subscriber hears what the database holds for each record another tab announces, so a late announcement of an older write no longer hands it a stale value.

<!-- entry: fix -->
