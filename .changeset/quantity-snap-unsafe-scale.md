---
'@weasel-js/quantity': patch
---

`snapToStep` rounds to the nearer step when the origin carries many decimal places, so `snapToStep(10.5, 1, 1e-15)` lands on the tenth step rather than the eleventh.

<!-- entry: fix -->
