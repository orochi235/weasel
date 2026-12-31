## The hull documentation promises stencil clipping on multisampled targets where the renderer cuts geometry
- where: packages/renderer/src/batchHull.ts:16 (module documentation)
- scenario: Render a solid batched rectangle across a turned convex group clip on an antialiased WebGL canvas. The documented stencil path would test the clip at each sample. In `draw/clip.ts`, `hullMap` returns null, `cutsSlanted` permits the cut, and `cutPlanesFor` supplies the polygon planes. The batch clips the rectangle on the CPU, which can change samples at the clip edge. The documentation should describe the CPU cut and identify when the stencil is used.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback description predates convex CPU cuts
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 1 findings, files read: 4 -->
