## Hull clipping can drop a visible edge when its packed origin is out of range
- where: packages/renderer/src/batchHull.ts:317 (planesOf)
- scenario: In a 16384-by-1024 shared buffer, use a viewport spanning window x=15360 to 16384 and a convex clip with an edge from (16300, 0) to (16600, 600). The edge crosses the viewport, but the nearest point on its line to the viewport center has x=16419.2. The batch keeps or drops every fragment for that plane based on the center. The stencil still divides the viewport along the edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unencodable plane origin treated as proof the edge misses the viewport
- confidence: sure

## WebGPU hull clips choose the opposite horizontal boundary row from their stencil
- where: packages/renderer/src/batchHull.ts:312 (planesOf)
- scenario: On a single-sampled WebGPU canvas at DPR 1, clip a covering rect with the straight polygon M 4 10.5 L 30 10.5 L 24 20.5 L 8 20.5 Z. At x=15 the batched fill drops row 10 and paints row 20. Materialize the same clip for a custom draw and the stencil paints row 10 and drops row 20. The same group can therefore clip its children differently depending on their draw path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/clip.ts
- size: design
- cause: WebGL's horizontal tie rule applied to WebGPU's top-down rasterizer
- confidence: sure

## A partial context event target can make renderer disposal throw
- where: packages/renderer/src/contextLoss.ts:39 (watchContextLoss)
- scenario: Supply a WebGL adapter whose canvas exposes addEventListener but omits removeEventListener, a shape the Partial<EventTarget> parameter admits. Registration succeeds, but disposal throws in detach before renderer resource cleanup and a second dispose is ignored. A watch needs both methods to register and tear down safely.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only half of the listener lifecycle is feature-detected
- confidence: sure

## Clipped geometry can push a batch past its vertex cap
- where: packages/renderer/src/batchStage.ts:163 (appendFan)
- scenario: Stage 8191 quads in a run that allows slanted cuts, then push a quad whose clip cuts off just one corner. The four input vertices fit the 32768-vertex cap, but the five output vertices take the flush to 32769. Clipping a mesh amplifies this further because each cut triangle appends a fan on top of the original vertex block, increasing peak staging and GPU allocation beyond the cap.
- evidence: read
- severity: low
- fix: packages/renderer/src/drawBatch.ts, packages/renderer/src/draw/batch.ts
- size: design
- cause: batch limit checked on input geometry before clipping expands it
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 4 findings, files read: 4 -->
