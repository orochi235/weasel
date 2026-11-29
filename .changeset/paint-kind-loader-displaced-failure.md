---
'@weasel-js/renderer': patch
---

A paint-kind loader that fails after being displaced no longer logs or rejects `warmPaintKinds`. The live loader answers, and the displaced one loads again if it is uncovered.

<!-- entry: fix -->
