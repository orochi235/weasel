---
'@weasel-js/renderer': patch
---

A WebGPU renderer given a `context` that belongs to a different canvas than its `canvas` throws when constructed, instead of sizing one canvas and presenting into the other.

<!-- entry: fix -->
