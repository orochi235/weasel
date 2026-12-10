---
'@weasel-js/renderer': patch
---

A batched shape that touches its clip only along an edge draws nothing. A corner lying on a clip edge is no longer staged twice.

<!-- entry: fix -->
