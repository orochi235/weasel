## Snapping a collinear polygon can turn a zero-area clip into visible pixels
- where: packages/renderer/src/batchHull.ts:162 (buildHull)
- scenario: A group clips a filled child with a closed straight-edge path whose corners map to window coordinates (0, 0), (10, 9.98046875) and (30, 29.94140625). These exact coordinates lie on one line. Snapping gives (0, 0), (10, 10) and (30, 29.9375). The shader keeps pixel center (5.5, 5.5) because the new edge along y = x has an inward normal pointing toward +x and wins the tie. The zero-area source path should hide the child entirely.
- evidence: read
- severity: low
- fix: packages/renderer/src/batchHull.ts
- size: function
- cause: area classified only after snapping
- confidence: sure

## A hull edge outside the packed-origin range is replaced with a constant on wide targets
- where: packages/renderer/src/batchHull.ts:350 (planesOf)
- scenario: On a device supporting a 20,000-pixel-wide single-sampled canvas, place a polygon clip's vertical right edge at window x = 17,000. The edge misses the packed-origin square, so its half-plane is replaced by an always-keep test because the viewport center is at x = 10,000. Content between x = 17,000 and the canvas edge can then draw through the clip, while the snapped stencil polygon still enforces the real edge. The renderer requests the adapter's reported WebGPU texture dimension limit, and the hull path does not enforce a viewport bound for this assumption.
- evidence: read
- severity: low
- fix: packages/renderer/src/batchHull.ts
- size: function
- cause: origin bounds treated as fragment bounds
- confidence: sure

## A convex polygon touching the clip along an edge can be reported as nonempty
- where: packages/renderer/src/batchClip.ts:203 (cutConvexPolygon)
- scenario: Use the documented convex-polygon helper with the vertices (0, 0), (2, 0), (2, 1), (2, 2), (0, 2) and a clip box from (2, 0) to (4, 2). Each of the three vertices at x = 2 survives all four passes, so the helper returns 3 for a line segment. Its documented empty-result signal is a count below 3, and a caller using that check would emit a degenerate triangle.
- evidence: read
- severity: low
- fix: packages/renderer/src/batchClip.ts
- size: function
- cause: vertex count used as a substitute for positive area
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 3 findings, files read: 4 -->
