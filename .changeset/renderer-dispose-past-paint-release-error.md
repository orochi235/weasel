---
'@weasel-js/renderer': patch
---

`dispose()` frees a renderer's GPU resources even when a paint kind's release throws, then rethrows the error.

<!-- entry: fix -->
