---
'@weasel-js/storage': patch
---

A record cache keeps its own newer write when another tab's older change to the same record reaches it late.

A change heard for a record the cache has written is now read back from storage before it is taken.

<!-- entry: fix -->
