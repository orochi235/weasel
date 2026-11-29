---
'@weasel-js/renderer': patch
---

A paint-kind loader that fails after another loader displaced it no longer logs an error or rejects `warmPaintKinds`; the live loader answers, and the displaced one loads again if it is uncovered.

<!-- entry: fix -->
