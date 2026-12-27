---
"@weasel-js/renderer": patch
---

Resizing a WebGPU canvas while a pass is open on it clears it and shows what the rest of the pass draws, even when the size is unchanged.

<!-- entry: fix visual -->
