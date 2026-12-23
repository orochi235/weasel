---
'@weasel-js/geom': patch
---

`worldEditToStorage` stores rounded corners as the curves they draw under a pose that stretches or skews, so the stored path draws back where it was edited.

Under a pose that only moves, rotates, or scales uniformly, corners stay editable as before.

<!-- entry: fix -->
