---
'@weasel-js/core': patch
---

A pick routed to a view id on a canvas with no view registry reads the canvas's id frame under `geometry.picking: 'pixels'`, and its level of detail, as any pick asked with the canvas's own camera does.

<!-- entry: fix -->
