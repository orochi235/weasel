---
"@weasel-js/routing": minor
---

`useElementSize` answers `measured`: false while no element is mounted or before the first measurement, so a measured `0 × 0` can be told from one that has not been measured.

<!-- entry: api -->
