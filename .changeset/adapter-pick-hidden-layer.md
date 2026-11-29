---
'@weasel-js/core': minor
---

Picking over a bare adapter passes over a node on a layer its `getLayers` reports `visible: false`, which the canvas does not paint. `PickAdapter` takes an optional `getLayers`; a view's own `layerIsPainted` gate still wins.

<!-- entry: fix api -->
