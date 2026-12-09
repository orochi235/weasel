---
'@weasel-js/pdf': patch
---

A solid or gradient fill's opacity passes through a group's color matrix in the PDF as it does on canvas, so a matrix that sets alpha now makes a translucent paint opaque.

<!-- entry: fix visual -->
