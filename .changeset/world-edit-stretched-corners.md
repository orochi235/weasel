---
'@weasel-js/geom': patch
---

Under a pose that stretches or skews, `worldEditToStorage` stores rounded corners as curves, so they draw back where they were edited.

Under a pose that only moves, rotates, or scales uniformly, corners stay editable as before.

<!-- entry: fix -->
