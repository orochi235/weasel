---
'@weasel-js/devtools': patch
---

A closing or replaced devtools panel clears its overlays from every canvas, even when one canvas throws while letting go. The error goes to the console instead of to whoever closed the connection.

<!-- entry: fix -->
