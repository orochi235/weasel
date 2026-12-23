---
'@weasel-js/storage': patch
---

A record cache no longer reports another writer's older value after an edit an `onOverruled` listener makes to the same record.

<!-- entry: fix -->
