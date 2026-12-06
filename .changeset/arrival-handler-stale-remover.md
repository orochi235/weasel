---
'@weasel-js/core': patch
---

Removing an arrival handler with the remover from an earlier `setArrivalHandler` call leaves a later installation of the same function in place.

<!-- entry: fix -->
