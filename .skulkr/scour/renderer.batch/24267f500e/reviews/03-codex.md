## A mesh fully removed by clipping still consumes batch vertices
- where: packages/renderer/src/batchStage.ts:139 (fitMesh)
- scenario: With slanted CPU cuts enabled and a clip of [0,10] × [0,10], stage the triangle (8,14), (14,8), (14,14). Its bounds overlap the clip and no single clip edge rejects every vertex, but the intersection is empty. The triangle contributes no indices and its three vertices stay staged. A frame with many such meshes and no surviving geometry keeps growing the vertex buffer even after the batch cap triggers flushes, because the empty-run path in flushBatch skips reset.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing vertex rollback when triangle clipping emits no indices
- confidence: sure

## A hull can drop a slanted edge that crosses a large viewport
- where: packages/renderer/src/batchHull.ts:317 (planesOf)
- scenario: On a single-sample 16384 × 16384 viewport, take the counterclockwise triangle with window-space corners (16000,0), (17600,4000), (16000,4000). The first edge crosses the viewport near the bottom right, yet the viewport center projects to approximately (17748,4370) on its line. The x origin cannot be packed, so the shader gets an always-pass plane because the center is above the edge. It keeps (16300.5,50.5), which the snapped stencil triangle excludes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: treating an unencodable projected origin as proof that an edge misses the viewport
- confidence: sure

## A partial event target can attach listeners that throw on teardown
- where: packages/renderer/src/contextLoss.ts:39 (watchContextLoss)
- scenario: Pass an event adapter exposing addEventListener without removeEventListener, as allowed by Partial<EventTarget>. The watch registers both handlers and detach then throws when it tries to remove the first, leaving both attached. The helper should decline targets it cannot unsubscribe from.
- evidence: read
- severity: low
- fix:
- size: line
- cause: validating subscription without validating unsubscription
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 3 findings, files read: 4 -->
