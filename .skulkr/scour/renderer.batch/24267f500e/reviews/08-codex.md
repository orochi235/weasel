## A hull edge can be discarded even when it crosses the viewport
- where: packages/renderer/src/batchHull.ts:334 (planesOf)
- scenario: On a single-sample 16,384 × 16,384 target, use window-space triangle corners (12,000, 22,000), (20,000, 6,000), and (20,000, 22,000). Its slanted edge is x + y/2 = 23,000. The perpendicular projection of the viewport center onto this line has x = 16,761.6, outside the packed origin range. The fallback sees that the center is outside and sets the entire half-plane to empty. The clip therefore hides even a fragment at (16,000.5, 15,000.5), which lies inside all three edges and is covered by the snapped stencil polygon.
- evidence: read
- severity: low
- size: function
- cause: unrepresentable projected origin treated as proof of no viewport intersection
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 1 findings, files read: 4 -->
