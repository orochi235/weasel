---
'@weasel-js/forge': patch
---

`watchRecovery()` treats a served file it cannot read for now, as under a directory without search permission, as unchanged rather than deleted, and keeps checking it.

<!-- entry: fix -->
