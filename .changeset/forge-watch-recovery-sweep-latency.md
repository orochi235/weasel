---
'@weasel-js/forge': patch
---

`watchRecovery()` pushes a change its quiet check finds half a second later, rather than a whole `quietMs` later.

<!-- entry: fix -->
