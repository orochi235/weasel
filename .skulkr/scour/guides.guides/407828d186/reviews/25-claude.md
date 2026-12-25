## `matchSpacing` drops both snaps when each axis's move undoes the other, though either stands alone
- where: packages/guides/src/guides/alignment/spacing.ts:269 (matchSpacing)
- scenario: box (100,100,10,10), tolerance 5 on both axes. Left neighbor L (60,91,28,10) shares only y 100..101 with it; upper neighbor T (91,60,10,28) shares only x 100..101. Far-off pairs give one 14 gap on x ((1000,1000,10,10) and (1024,1000,10,10)) and one on y ((2000,2000,10,10) and (2000,2024,10,10)). Each axis alone finds a valid +2 snap (gap 12 → 14). At (102,102) the box has left L's rows and T's columns, so `keepX` and `keepY` are both false in the same pass and both are nulled: the result is `{dx: 0, dy: 0}` with no gaps. Drop one, and the other holds: with y dropped the box is at (102,100), still in L's row with its 14 gap. The comment above the loop says dropping one can change the other's answer, but the loop tests both before dropping either. One snap (the nearer) should survive.
- evidence: read
- severity: medium
- size: line
- cause: both axes dropped at once from one combined check
- confidence: sure

## `matchSpacing` can land the box on a target when both axes snap
- where: packages/guides/src/guides/alignment/spacing.ts:266 (matchSpacing)
- scenario: box (100,100,10,10), tolerance 5. Left neighbor (78,100,10,10), upper neighbor (100,78,10,10), a 14 gap on each axis elsewhere (as in the finding above), and D at (111,111,10,10), clear of the box diagonally. x offers +2 and y offers +2. `runsInto` is asked per axis with the other axis unmoved, where D shares no row or column with the box, so neither offer is refused. The combined landing (102,102)..(112,112) overlaps D by 1 on both axes, and the recheck loop asks only `equalGaps`, which still holds, so `{dx: 2, dy: 2}` is returned. The rule (`docs/unruled.md`, 2026-12-23, and the `spacingOffers` doc) is that an equal-spacing placement never runs a box into a sibling it stood clear of. The final check should test the combined placement too and drop one axis.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/sources/spacing.ts (its `holds` also asks `equalGaps` alone)
- size: function
- cause: collision checked per axis, never at the combined landing
- confidence: sure

## `measureGaps` misses a visible gap that the mirrored layout reports, so equal spacing depends on direction
- where: packages/guides/src/guides/alignment/spacing.ts:93 (measureGapSpans)
- scenario: tall A (0,0,10,100), B (20,0,10,40), C (30,60,10,40). C's nearest box to its left is A, with a clear 20 gap at y 60..100, but gaps are measured only `'after'` each box, and A's nearest on the right is B. `measureGaps(…, 'x')` gives only 10..20. Mirror the layout (A on the right, B and C to its left) and both gaps, 10 and 20, come back. So a box dragged beside another in row y 60..100 cannot snap to the 20 gap between A and C in one layout and can in its mirror image. It also disagrees with `equalGaps`/`neighborGaps`, which look both ways: while C itself is the moving box, its 20 gap to A is found as its own and marked, and once C is dropped the same gap is no reference for the next box. The doc describes the one-sided search; the ruling of 2026-11-10 covers only ties.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/guides/alignment/spacing.pbt.test.ts (its oracle repeats the one-sided search)
- size: function
- cause: neighbor relation is not symmetric and only one side is measured
- confidence: likely

## Boxes with a negative width or height are measured inside out
- where: packages/guides/src/guides/alignment/spacing.ts:10 (lo / hi)
- scenario: `positiveBox` in core documents that a resize past the opposite edge leaves a bare box with negative extents. `lo` returns `b.x` and `hi` returns `b.x + b.width` with no normalization, so such a box has `lo > hi`. `measureGaps([{x:0,y:0,width:10,height:10}, {x:40,y:0,width:-10,height:10}], 'x')` reports the gap 10..40 (size 30), where the second box covers 30..40 and the gap is 10..30 (size 20). As the moving box, `matchSpacing({x:68,y:0,width:-10,height:10}, …)` over the row 0..10, 30..40, 100..110 with tolerance 5 finds no snap, while the same box written as (58,0,10,10) snaps by +2. `deriveAlignmentGuides` normalizes its targets (through `axisAlignedBounds`), so alignment and spacing disagree about the same box.
- evidence: read
- severity: medium
- size: function
- cause: extents not normalized at the public entry points
- confidence: sure

## `deriveAlignmentGuides` gives a `page` with negative extents an inverted span
- where: packages/guides/src/guides/alignment/derive.ts:60 (deriveAlignmentGuides)
- scenario: targets go through `visualBoundsViaDescriptor`, which makes the box positive, but `opts.page` is emitted raw. `page: {x:0, y:100, width:200, height:-100}` gives its x guides `span: {min: 100, max: 0}`. `merged` and `stretchSpan` take min and max of the ends as if ordered, so stretching that span over a box at y 20..30 gives 20..30, which covers neither page edge; it should be 0..100. The same box passed as a target gives `{min: 0, max: 100}`.
- evidence: read
- severity: low
- size: line
- cause: page box not normalized as targets are
- confidence: sure

## A guide op inverted twice before it is applied forgets where its guide goes
- where: packages/guides/src/guides/ops.ts:42 (addGuideOp)
- scenario: the store holds [a, b]. `createAddGuideOp(store, g, 0).invert().invert().apply(null)` leaves [a, b, g], where the op itself gives [g, a, b]: the unapplied inverse is a fresh `createRemoveGuideOp(store, guide)`, whose own unapplied inverse is `addGuideOp(store, guide, undefined, op)` with no index. `createRemoveGuideOp` already guards this case for itself with `undoes`; add does not. A replace between two ids has the same loss through `inverseOf`: with [a, b, c], apply `createReplaceGuideOp(store, a, d)`, then `const undo = op.invert()` and `const redo = undo.invert()`, then apply `undo` and `redo`: the list ends [b, c, d] rather than [d, b, c]. `createHistory` replays the original op, so its own redo is unaffected; a caller that takes the redo from the inverse before running it is not.
- evidence: read
- severity: low
- size: function
- cause: the inverse of an unapplied add does not carry the add's index
- confidence: sure

## `siblingIds` throws for a container with a very large number of children
- where: packages/guides/src/guides/alignment/sceneBounds.ts:107 (withDescendants)
- scenario: `stack.push(...scene.childrenOf(id))` passes every child as an argument. With a moving group that holds children in the low hundreds of thousands (an imported point cloud or map), the engine's argument limit is passed and `siblingBounds(scene, [group])` throws `RangeError: Maximum call stack size exceeded` instead of returning the siblings. Pushing in a loop has no such limit.
- evidence: read
- severity: low
- size: line
- cause: unbounded argument spread
- confidence: likely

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

<!-- done: 7 findings, files read: 13 -->
