---
'@weasel-js/quantity': patch
---

`snapToStep` rounds to the nearer step when the origin carries many decimal places. `snapToStep(10.5, 1, 1e-15)` lands on the tenth step, not the eleventh.

<!-- entry: fix -->
