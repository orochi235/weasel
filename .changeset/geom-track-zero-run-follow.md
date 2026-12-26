---
"@weasel-js/geom": patch
---

`runPlaceAt` and `placeAlongRun` hold items at a zero-width run's one station under `past: 'follow'` or `'hold'`, rather than carrying them on along its tangent.

<!-- entry: fix -->
