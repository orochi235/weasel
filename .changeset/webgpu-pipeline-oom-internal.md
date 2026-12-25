---
'@weasel-js/renderer': patch
---

A WebGPU pipeline the GPU fails to make for lack of memory, or for an internal error, is refused like an invalid one

A replacement shader whose pipeline fails that way no longer takes over from its predecessor, and no later draw uses the failed pipeline.

<!-- entry: fix -->
