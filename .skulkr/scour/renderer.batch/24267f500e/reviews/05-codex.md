## A convex clip can discard its visible corner on a large framebuffer
- where: packages/renderer/src/batchHull.ts:320 (planesOf)
- scenario: On a 16,000 × 16,000 single-sample viewport, take a polygon with window-space corners (15000,16000), (16000,14000), and (16000,16000). Its diagonal keeps 2x + y ≥ 46000, including visible pixels near the upper right. The closest point on that line to the viewport center (8000,8000) is (16800,12400). Since the origin x cannot be packed, the code replaces the diagonal with a plane rejecting every fragment based on the center alone. The snapped stencil polygon still covers the corner.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unencodable plane origin mistaken for an offscreen line
- confidence: sure

## Fully clipped meshes can grow an empty batch past its vertex cap
- where: packages/renderer/src/batchStage.ts:139 (fitMesh)
- scenario: On a multisampled target, draw many gradient-filled copies of the triangle (9,12), (12,9), (12,12) under a rect clip from (0,0) to (10,10). No single clip edge excludes all three vertices, but cutting the triangle to the whole rect emits no indices. fitMesh leaves the source vertices in nVerts. When subsequent copies hit the vertex cap, flushBatch sees zero indices and leaves those vertices staged. The vertex buffer keeps growing with every invisible copy until the frame ends or a nonempty run flushes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero-output mesh leaves its source vertices staged
- confidence: sure

## A partial loss event target can register listeners that detach cannot remove
- where: packages/renderer/src/contextLoss.ts:39 (watchContextLoss)
- scenario: Supply a wrapped or mocked context canvas that forwards addEventListener and has no removeEventListener, a shape accepted by the Partial<EventTarget> parameter. The watch installs both listeners. Renderer disposal then throws at detach and leaves the callbacks attached. Only create a watch when its target supports both listener operations.
- evidence: read
- severity: low
- fix:
- size: line
- cause: partial target checked for registration only
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 3 findings, files read: 4 -->
