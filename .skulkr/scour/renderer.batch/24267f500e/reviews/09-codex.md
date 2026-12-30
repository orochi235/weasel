## Hull clipping drops a visible edge beyond device pixel 16384
- where: packages/renderer/src/batchHull.ts:350 (planesOf)
- scenario: On a WebGL implementation that supports a 20000×256 drawing buffer, render a single-sampled 1000×256 shared-canvas tile at device x=17000. Clip an opaque batched rect with a closed polygon whose vertical right edge is at tile-local x=400 and whose other sides extend beyond the tile. The right edge misses the origin-packing square. The tile midpoint at x=17500 lies outside it, so the plane rejects the whole tile, including pixels at x=17000–17399 that the stencil would keep.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/clip.ts
- size: function
- cause: origin-packing bounds used as viewport bounds
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 1 findings, files read: 4 -->
