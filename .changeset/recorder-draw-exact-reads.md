---
"@weasel-js/renderer": patch
---

The vertex upload tracker takes an upload's stride only from a draw that reads its bytes, not one whose indices or attribute strides skip them.

<!-- entry: rank=-5 fix -->
