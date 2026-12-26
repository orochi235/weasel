---
"@weasel-js/renderer": patch
---

A WebGL render target that runs out of GPU resources partway through its creation throws and frees what it made.

A resolve that cannot allocate its working copy throws with the source's pixels kept, so it can be tried again.

<!-- entry: fix -->
