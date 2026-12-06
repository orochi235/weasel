---
'@weasel-js/storage': patch
---

A record cache opens holding what storage holds for a record another writer changed while it was being read, rather than that writer's possibly older value.

<!-- entry: fix -->
