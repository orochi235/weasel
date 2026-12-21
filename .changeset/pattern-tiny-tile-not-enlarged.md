---
'@weasel-js/renderer': patch
---

A texture pattern with a tile smaller than 0.0001 units repeats at its own size on every path, instead of at 0.0001 where a shape or text draws it outside the batch.

<!-- entry: fix visual -->
