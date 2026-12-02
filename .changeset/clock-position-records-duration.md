---
'@weasel-js/clock': minor
---

`holdPosition` keeps the pass of a position recorded at the declared duration after that duration changes.

`clockPosition` now records `measured`, the duration its `elapsed` was counted in (null for a run that never ends), in every position. A record without it reads as before.

<!-- entry: fix api data -->
