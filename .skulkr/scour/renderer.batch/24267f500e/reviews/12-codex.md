## Snapping can turn a fully retraced clip into a filled triangle
- where: packages/renderer/src/batchHull.ts:175 (buildHull)
- scenario: On a 64 × 64 single-sampled canvas at DPR 1, use an identity-transformed group clip built from `M 0 0 L 30 29.94140625 L 60 59.875 L 30 29.94140625 L 10 9.98046875 Z`. The trip to (60, 59.875) is retraced exactly, and the return from (30, 29.94140625) to (0, 0) retraces its outgoing edge with one extra anchor. The contour has zero fill under either fill rule. The spur bypasses the all-collinear check. Snapping bends the subdivided return to (10, 10) while (30, 29.94140625) snaps to (30, 29.9375). Collinear cleanup removes the spur and leaves a convex triangle that passes pixel centers on the diagonal, such as (5.5, 5.5). A child covering the clip draws pixels where the original clip is empty.
- evidence: read
- severity: low
- fix: packages/renderer/src/batchHull.ts
- size: function
- cause: retraced edges with unequal subdivisions snap to different lines
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 1 findings, files read: 4 -->
