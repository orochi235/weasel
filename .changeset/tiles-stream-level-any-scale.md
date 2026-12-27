---
'@weasel-js/tiles': patch
---

A `TileStream` picks its level from its own `level` and `maxHeld`, whatever the view's scale.

A view over the cap at every level keeps the finest level that wants the fewest tiles, and a level the scheme cannot name is passed over for one it can.

<!-- entry: fix -->
