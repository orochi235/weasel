---
'@weasel-js/renderer': minor
---

On WebGPU, batched content under a convex clip keeps the row the stencil keeps where a horizontal clip edge crosses pixel centers.

A `GpuDevice` can say which way its rasterizer sends those ties with the optional `limits.horizontalTieUp`; unset keeps WebGL's rule.

<!-- entry: fix visual api -->
