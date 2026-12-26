---
'@weasel-js/storage': patch
---

A record cache, and an IndexedDB subscription, no longer retry reading another writer's change when the storage is gone; the next change heard reads it.

<!-- entry: fix -->
