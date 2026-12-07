---
'@weasel-js/renderer': patch
---

A retained group redraws when its effect's overlapping uniform writes, such as `u_weights` and `u_weights[0]`, come in a different order.

<!-- entry: fix visual -->
