---
'@weasel-js/renderer': patch
---

On WebGPU, a deleted texture, buffer, or target that no pending command uses is freed at once.

An idle renderer that creates and deletes resources no longer holds them until its next draw.

<!-- entry: fix -->
