## `matchSpacing` drops both axes' snaps when each undoes the other, though either alone holds
- where: packages/guides/src/guides/alignment/spacing.ts:279 (matchSpacing)
- scenario: targets A(0,49,10,10), B(30,49,10,10), C(49,0,10,10), D(49,30,10,10), box (57,57,10,10), tolerance 5. On x the box goes +3 to reproduce A–B's 20 gap; on y it goes +3 to reproduce C–D's. Placed at (60,60) it has left both B's row (y 49..59) and D's column, so `keepX` and `keepY` are both false in the same pass, both are nulled, and the result is `{dx: 0, dy: 0}` with no gaps. `spacingOffers` checked each snap with only its own axis moved, so dropping just one leaves the other valid: the match should be dx 3 or dy 3.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/guides/alignment/spacing.test.ts
- size: function
- cause: both failing axes are dropped at once instead of one, then rechecking
- confidence: sure

## `matchSpacing` can run the box into a diagonal target when both axes snap
- where: packages/guides/src/guides/alignment/spacing.ts:280 (matchSpacing)
- scenario: targets A(0,50,10,30), B(30,50,10,30), C(50,0,30,10), D(50,30,30,10), T(68,68,10,10), box (57,57,10,10), tolerance 5. Alone, dx +3 is clear of T (no shared rows) and dy +3 is clear of T (no shared columns), so each passes `runsInto`. Together the box lands at 60..70 on both axes and overlaps T by 2×2, though it stood clear of T. The combined recheck asks only `equalGaps`, never `runsInto`, so the overlap stands, against the ruling in docs/unruled.md (2026-12-23) that a placement never runs a box into a sibling it stood clear of.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/guides/alignment/spacing.test.ts
- size: function
- cause: collision checked per axis, not at the combined landing
- confidence: sure

## `measureGaps` finds different gaps in a layout and its mirror image
- where: packages/guides/src/guides/alignment/spacing.ts:97 (measureGapSpans)
- scenario: a tall box A(0,0,10,100), N(20,0,10,40) and F(40,60,10,40). Only `'after'` neighbors are asked for, so A's one nearest to the right is N and the clear 30 gap between A and F is never measured, though A is F's nearest neighbor on the left. Mirror the layout on x and F's nearest to the right is A, so the same 30 gap is measured. A dragged box therefore snaps to a 30 spacing in one layout and not in its mirror. It also disagrees with the box's own gaps: `equalGaps` asks both sides, so a box standing at F has that 30 gap as its own, while a target at F has none.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/guides/alignment/spacing.pbt.test.ts
- size: function
- cause: reference gaps collected from one side only
- confidence: likely

## `measureGaps` and `matchSpacing` ignore the `rotation` and `transform` a `Bounds` carries
- where: packages/guides/src/guides/alignment/spacing.ts:10 (lo / hi)
- scenario: `Bounds` is geom's `FramedRect`, with optional `rotation` and `transform`. A target `{x: 30, y: 0, width: 40, height: 10, rotation: Math.PI / 2}` is drawn over x 45..55, y -15..25, but is measured as x 30..70, y 0..10. Beside A(0,0,10,10) the gap comes out 20 where the drawn one is 35, and the box snaps to spacing that is not there. The moving box is misread the same way. `deriveAlignmentGuides` given the same target reads its visual box, so alignment and spacing disagree about one sibling. Either axis-align the inputs or take a plain `Rect`.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/guides/alignment/types.ts
- size: design
- cause: parameter type is a framed box, reader treats it as axis-aligned
- confidence: sure

## `measureGaps` and `matchSpacing` measure a box with a negative width or height inside out
- where: packages/guides/src/guides/alignment/spacing.ts:11 (hi)
- scenario: `measureGaps([{x:0,y:0,width:10,height:10}, {x:40,y:0,width:-10,height:10}], 'x')`. The second box spans 30..40, but `lo` answers 40 and `hi` 30, so the gap is reported as 10..40 (30) rather than 10..30 (20). With a negative height, `overlap` finds no shared range and the box has no gaps at all. A flipped box is ordinary here: core's `positiveBox` says a resize past the opposite edge leaves one, and docs/unruled.md reads such a rect as the box it spans elsewhere (marquee, `fitViewToBounds`).
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/guides/alignment/spacing.test.ts
- size: function
- cause: inputs not normalized to positive extents
- confidence: sure

## `deriveAlignmentGuides` reads `page` raw, so a turned page offers lines it is not drawn on
- where: packages/guides/src/guides/alignment/derive.ts:60 (deriveAlignmentGuides)
- scenario: `page: {x: 0, y: 0, width: 200, height: 100, rotation: Math.PI / 2}` type-checks and is drawn over x 50..150, y -50..150, yet the edge lines come out at x 0 and 200, y 0 and 100. The earlier ruling's reason is wrong for this code: it says `Bounds` has no rotation, but `Bounds` is `FramedRect` (packages/geom/src/poseFrame.ts:30), which declares both `rotation?` and `transform?`, so the field is inside the type. The same object passed as a target gives the drawn edges. Either take `Rect` for `page`, or axis-align it as targets are.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/derive.ts, packages/guides/src/guides/alignment/types.ts
- size: design
- cause: `page` typed as a framed box but read as a plain one
- confidence: sure

## A page box with a negative size gives alignment guides an inverted `span`
- where: packages/guides/src/guides/alignment/derive.ts:37 (deriveAlignmentGuides)
- scenario: `page: {x: 100, y: 100, width: -100, height: -50}` (the box 0..100 × 50..100) emits x guides with `span: {min: 100, max: 50}`. Merged with a sibling edge at the same x whose y range is 60..80, the span becomes 60..80 and loses the page's 50..100, though `span` is documented to cover every box that produced the line. Targets go through `axisAlignedBounds`, which makes extents positive; the page does not.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/derive.ts
- size: line
- cause: page skips the normalization targets get
- confidence: sure

## An add op's index is lost when its inverse is inverted before being applied
- where: packages/guides/src/guides/ops.ts:121 (createRemoveGuideOp)
- scenario: store holds [a, b]. `const add = createAddGuideOp(store, c, 0)`; `add.invert().invert().apply(null)` gives [a, b, c], where `add.apply(null)` gives [c, a, b]. The add's inverse is a plain `createRemoveGuideOp(store, guide)`, whose inverse before apply is `addGuideOp(store, guide, undefined, op)`, so the index is dropped. The other direction is handled: a remove's inverse carries `undoes`, "so an inverse inverted again is that op". An applied swap has the same loss: `op.invert().invert()` puts `to` at the end rather than where `from` stood.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/ops.ts, packages/guides/src/guides/ops.test.ts
- size: function
- cause: remove op built as an inverse does not remember the add it undoes
- confidence: sure

## `siblingIds` throws a `RangeError` when a moved container has very many children
- where: packages/guides/src/guides/alignment/sceneBounds.ts:107 (withDescendants)
- scenario: `siblingBounds(scene, [group])` where the group holds a few hundred thousand marks (a scatter plot or an imported map in one group). `stack.push(...scene.childrenOf(id))` passes every child as an argument and exceeds the engine's argument limit, so it throws "Maximum call stack size exceeded" instead of answering the siblings. geom's `minOf` and `maxOf` exist to avoid the same spread.
- evidence: read
- severity: low
- size: line
- cause: unbounded argument spread
- confidence: likely

## A guide whose `span` is open at one end is given infinite path coordinates
- where: packages/guides/src/guides/layer.ts:101 (createGuidesLayer draw)
- scenario: `{id: 'g', axis: 'x', offset: 50, span: {min: 0, max: Infinity}}`, a ray, which `span`'s `number` ends accept. The end projects to `Infinity` and goes into `tickedSegment` as is, so the path holds infinite coordinates for the segment and its far tick, which a stroke cannot be built from. It should run from the finite end to the canvas edge. The canvas extent is at hand in `dims`, and the unspanned branch already draws to it. The y branch does the same.
- evidence: read
- severity: low
- size: function
- cause: span ends not clipped to the canvas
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

<!-- done: 10 findings, files read: 13 -->
