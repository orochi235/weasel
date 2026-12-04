## Equal-spacing "tied for nearest" uses exact equality, so float-drifted ties drop a gap
- where: packages/guides/src/guides/alignment/spacing.ts:70 (measureGapSpans); same shape at spacing.ts:194-196 (ownGaps)
- scenario: box A at x 0..100; boxes C1 and C2 stacked to its right, both overlapping A's y range, with left edges 200 and 200.00000000001 (a row aligned by computation: `rectFromPlane` through a parallax plane, a rotated pose's AABB, 0.1+0.2 arithmetic). `lo(C2) === lo(C1)` is false, so only A→C1 is measured; C2 does not block A→C1's strip either (`hitsStrip` needs `lo < g.max - EPS`), so the A→C2 gap simply vanishes. The comment's promise that every box tied for nearest is measured holds only for bit-identical edges, while every other comparison in the file is EPS-tolerant (1e-6). Should: treat `|lo(c) - lo(nearest)| <= EPS` as a tie (and in `ownGaps`, `hi(t) >= L - EPS` / `lo(t) <= R + EPS`).
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: exact float compare for tie
- confidence: sure

## `sameGuide` calls a guide with `span: undefined` different from the same guide without the key
- where: packages/guides/src/guides/sameGuide.ts:6 (sameGuide)
- scenario: store holds `{ id: 'g', axis: 'x', offset: 10 }`; a caller clearing a span writes `{ ...g, span: undefined }` (or vice versa). Key counts differ (4 vs 3), so `sameGuide` returns false: `useGuides.addGuide` writes and emits, and `createAddGuideOp`/`createReplaceGuideOp` record a real undo step for a change that alters nothing a reader sees (the field-by-field branch already treats an absent and an undefined span as equal). Should: compare the union of both objects' keys rather than requiring equal key counts.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/sameGuide.ts
- size: line
- cause: key-count check counts undefined-valued keys
- confidence: sure

## Files read
packages/guides/src/guides/alignment/derive.ts
packages/guides/src/guides/alignment/finite.ts
packages/guides/src/guides/alignment/index.ts
packages/guides/src/guides/alignment/match.ts
packages/guides/src/guides/alignment/sceneBounds.ts
packages/guides/src/guides/alignment/spacing.ts
packages/guides/src/guides/alignment/types.ts
packages/guides/src/guides/index.ts
packages/guides/src/guides/layer.ts
packages/guides/src/guides/ops.ts
packages/guides/src/guides/sameGuide.ts
packages/guides/src/guides/types.ts
packages/guides/src/guides/useGuides.ts

<!-- done: 2 findings, files read: 13 -->
