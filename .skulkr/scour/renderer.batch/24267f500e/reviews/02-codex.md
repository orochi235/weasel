## A hull can discard a real clip edge at the right edge of a wide canvas
- where: packages/renderer/src/batchHull.ts:316 (planesOf)
- scenario: On a 16384-device-pixel-wide single-sample canvas, use a closed polygon clip with a vertical right edge at x = 16383.5 and fill through the last column. That edge excludes the pixel centers on it under the hull tie rule. Its projected plane origin rounds to x = 16384, so the code replaces the plane with keep-all based on the viewport center and batched content paints the last column. A stencil draw still excludes that column.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Unpackable plane origin treated as proof that the edge misses the viewport
- confidence: sure

## A loss watch accepts targets that it cannot detach from
- where: packages/renderer/src/contextLoss.ts:39 (watchContextLoss)
- scenario: A supplied GL wrapper exposes a partial canvas event target with addEventListener but no removeEventListener. Renderer construction registers both callbacks. Disposing reaches detach, throws on the first removal, and leaves both callbacks registered. The helper accepts Partial<EventTarget>, so it can reject a target without both methods before registering anything.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Incomplete event-target capability check
- confidence: sure

## Fully clipped meshes can grow a single draw run beyond its vertex cap
- where: packages/renderer/src/batchStage.ts:139 (fitMesh)
- scenario: On a target that permits slanted cuts, render a dense layer of filled triangles just outside a clip corner in one frame. For example, a triangle with vertices (9,12), (12,9), and (12,12) passes the bounds and per-edge rejection checks for a clip from (0,0) to (10,10), but triangle clipping produces no indices and leaves its three original vertices counted. After 10,923 such triangles the run has passed its 32,768-vertex cap. The capacity checks try to flush, but an index-free flush does not reset the vertices. If an inside item follows, its batch uploads all the unused vertices too.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/flushBatch.ts
- size: function
- cause: Clipping drops every index without rolling back the staged vertices, and empty flushes skip reset
- confidence: sure

## A boundary-only rectangle cut returns a drawable vertex count
- where: packages/renderer/src/batchClip.ts:248 (clipEdge)
- scenario: Cut the quad (0,0), (2,0), (2,2), (0,2) to the box [-2,0] × [0,2]. The intersection is a line. Each edge that leaves or enters the boundary emits a crossing at the endpoint that was already kept, so clipConvexPolygon returns four vertices on that line. Its documented count convention requires fewer than three vertices for an empty drawable result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Boundary endpoints emitted both as retained vertices and as intersections
- confidence: sure

## Single-sample WebGPU hulls use the WebGL horizontal-edge tie rule
- where: packages/renderer/src/batchHull.ts:312 (planesOf)
- scenario: On a single-sample WebGPU backend using the top-left rasterization rule, clip a full-canvas fill to a rectangular polygon with its top at screen y = 10.5 and its bottom at y = 40.5. The stencil includes the top row's centers and excludes the bottom row's centers. The generated hull does the reverse because it includes horizontal ties facing up in screen coordinates. A batched fill and a custom draw can therefore disagree by a row at each clip boundary.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/clip.ts
- size: design
- cause: Backend-independent hull construction hardcodes WebGL tie breaking
- confidence: likely

## A clipped mesh can exceed the batch cap even when it draws pixels
- where: packages/renderer/src/batchStage.ts:163 (appendFan)
- scenario: Start with 32,000 vertices in a run. Stage a 600-vertex mesh of 200 disjoint triangles that each cross one axis-aligned clip edge on a target that permits slanted cuts. The preflight permits 600 more vertices. If the cuts each retain four corners, staging keeps the 600 input vertices and appends 800 output vertices. The resulting 33,400 vertices are uploaded together, past the 32,768-vertex per-flush cap.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/batch.ts, packages/renderer/src/drawBatch.ts
- size: design
- cause: Capacity preflight budgets source vertices only
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts
<!-- done: 6 findings, files read: 4 -->
