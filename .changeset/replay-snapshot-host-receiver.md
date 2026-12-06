---
'@weasel-js/replay': patch
---

A recording session calls its host's `snapshot()` on the host, so a class host whose `snapshot` reads `this` can record.

<!-- entry: fix -->
