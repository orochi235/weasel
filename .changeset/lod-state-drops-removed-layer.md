---
'@weasel-js/core': minor
---

A canvas drops the level-of-detail record of a scene layer it stops painting, so picking no longer reads that layer's last rungs. `LodState.keep(keys)` drops every walk key not named.

<!-- entry: fix api -->
