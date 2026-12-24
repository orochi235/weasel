---
'@weasel-js/core': patch
---

Loading or constructing a scene with a quantize rule leaves a locked node where it was saved, whether its own flag, an ancestor, or its layer locks it

<!-- entry: fix data -->
