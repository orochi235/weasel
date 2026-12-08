---
'@weasel-js/geom': patch
---

`writeAnchorField` leaves a handle, and the smooth handle opposite it, where they are when its length or angle is entered at the value it already has, and a new length keeps the handle's direction exactly.

<!-- entry: fix -->
