## A diagonal hull edge can disappear when its projected origin falls outside the packing range
- where: packages/renderer/src/batchHull.ts:333 (planesOf)
- scenario: On a 16384 × 16384 single-sample viewport, clip a filled child to the triangle with window-space corners (15000,15000), (17000,10000), and (17000,15000). The diagonal is 5x + 2y = 105000, whose projection of the viewport center has x about 16409. The origin cannot be packed, so the viewport center's outside classification becomes a reject-all plane. The visible portion of the triangle around (16000.5,14000.5) should still draw, as it does under its stencil polygon.
- evidence: read
- severity: low
- fix:
- size: function
- cause: treating an unrepresentable projected origin as proof that the edge misses the viewport
- confidence: sure

## Clipping a mesh can bypass the per-flush staging cap
- where: packages/renderer/src/batchStage.ts:144 (fitMesh)
- scenario: On a retained target, draw a gradient-filled tessellated mesh with 30,000 vertices in 10,000 separate triangles across one edge of a rect clip. With one vertex outside and two inside per triangle, the renderer's preflight admits the 30,000 source vertices into an empty run. The cut appends four vertices per triangle before compacting, peaking at 70,000 staged vertices and leaving 40,000 for a single upload. The documented 32,768-vertex bound should apply to the expanded run.
- evidence: read
- severity: low
- fix: packages/renderer/src/drawBatch.ts, packages/renderer/src/draw/batch.ts, packages/renderer/src/draw/patternBatch.ts
- size: design
- cause: the staging budget counts source vertices before triangle clipping expands them
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 2 findings, files read: 4 -->
