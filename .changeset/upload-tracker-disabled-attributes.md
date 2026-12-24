---
"@weasel-js/renderer": patch
---

The vertex upload tracker leaves disabled attributes out of an upload's stride when another attribute reading its buffer is enabled.

<!-- entry: rank=-5 fix -->
