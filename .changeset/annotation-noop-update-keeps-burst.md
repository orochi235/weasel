---
'@weasel-js/labkit': patch
---

An annotation `update` that changes nothing no longer splits the undo step that other updates under one `coalesceKey` are building.

<!-- entry: fix -->
