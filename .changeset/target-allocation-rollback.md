---
"@weasel-js/renderer": patch
---

Creating a WebGL render target that runs out of GPU resources partway frees what it made and throws, and a resolve that cannot allocate its working copy throws with the source's pixels kept, so it can be tried again.

<!-- entry: fix -->
