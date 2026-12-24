## A clip edge crossing a large viewport can be replaced by an always-pass plane
- where: packages/renderer/src/batchHull.ts:335 (planesOf)
- scenario: On a GPU supporting a single-sample 16384 × 8192 device-pixel viewport, clip a group to the convex polygon with window-space vertices (0, 0), (16384, 0), (16384, 6864), (16052, 8192), and (0, 8192). Its diagonal edge lies on x + y/4 = 18100 and cuts off the upper-right corner. The viewport center is inside that edge, but its perpendicular projection onto the line has x ≈ 16553, outside the packed origin range. The builder substitutes an always-pass plane. Batch content fills the cut-off corner, which the stencil drawn from the same snapped polygon excludes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unencodable perpendicular projection treated as proof that the edge misses the viewport
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 1 findings, files read: 4 -->
