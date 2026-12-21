---
'@weasel-js/renderer': patch
---

On WebGPU, deleting a texture, buffer, or render target that no pending command uses frees its GPU memory at once, so an idle renderer that creates and deletes resources no longer holds them until its next draw.

<!-- entry: fix -->
