---
'@weasel-js/prefs': patch
---

A prefs store closed again from inside its own storage adapter closes once, and both calls return the same promise.

<!-- entry: fix -->
