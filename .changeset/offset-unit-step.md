---
'@weasel-js/prefs-schema': patch
---

`prefDisplayBounds` gives a number leaf under a linear unit with a large `offset` the step its `scale` alone makes, so a step of 0.1 shown to two places stays 0.1 rather than 0.11.

<!-- entry: fix -->
