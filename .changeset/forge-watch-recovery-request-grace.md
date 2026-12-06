---
'@weasel-js/forge': patch
---

`watchRecovery()` leaves a change under half a second old to the file watcher when a request finds it, as its quiet check already did, so a save followed at once by a reload is not pushed twice.

<!-- entry: fix -->
