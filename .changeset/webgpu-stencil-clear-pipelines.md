---
'@weasel-js/renderer': patch
---

On WebGPU, `clearStencilBits` masks that differ only past the stencil's eight bits share one pipeline.

<!-- entry: fix perf -->
