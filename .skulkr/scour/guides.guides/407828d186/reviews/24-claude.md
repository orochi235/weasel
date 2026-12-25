## matchSpacing snapping both axes can run the box into a target it stood clear of
- where: packages/guides/src/guides/alignment/spacing.ts:275 (matchSpacing)
- scenario: Targets A{0,0,10,10}, B{30,0,10,10}, T{50,13,11.5,7}, C{65,35,10,10}, D{65,65,10,10}; `matchSpacing({63,2,10,10}, targets, {x:5,y:5})`. Alone, dx=-3 (20 gap to B) and dy=+3 (20 gap to C) each miss T, so both offers pass `runsInto`. Together the box lands at {60,5,10,10} and overlaps T by 1.5×2, having started clear of it. The recheck loop asks only `equalGaps` of the combined position, never `runsInto`, so it returns {dx:-3, dy:3}. It should drop one axis: the rule in docs/unruled.md (2026-12-23) is that an equal-spacing placement never runs a box into a sibling it stood clear of.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/sources/spacing.ts (its `holds` also checks only `equalGaps`)
- size: function
- cause: collision checked per axis, not at the combined landing
- confidence: sure

## matchSpacing drops both snaps when each only invalidates the other, though either alone stands
- where: packages/guides/src/guides/alignment/spacing.ts:280 (matchSpacing)
- scenario: Targets A{0,0,10,10}, B{30,0,10,10}, C{71,41,10,10}, D{71,71,10,10}; box {63,8,10,10}, tolerance 5. The x offer is dx=-3 (gap 40..60 equals A..B) and the y offer is dy=+3 (gap 21..41 equals C..D). Applied together, the box at {60,11} leaves both B's row and C's column, so `keepX` and `keepY` are both false and both are nulled in one pass. The result is {dx:0, dy:0} with no gaps. Either snap alone is valid and in tolerance, and removing either one restores the other, so one should survive (say, the nearer).
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: mutually conflicting snaps dropped simultaneously instead of one at a time
- confidence: sure

## measureGaps misses a visible gap when the left box has a nearer neighbor in other rows, but finds it in the mirrored layout
- where: packages/guides/src/guides/alignment/spacing.ts:96 (measureGapSpans)
- scenario: Tall A{0,0,10,100}, B{30,0,10,20}, C{60,60,10,20}. Only the 'after' side is walked, and A's nearest box to its right is B, so the clear 50-unit gap A..C in rows 60..80 is never measured, although A is C's nearest box on the left. Mirror the layout (A on the right) and both gaps are measured. So a box dragged to about 50 from a neighbor snaps to equal spacing in one layout and not in its mirror image (likewise top/bottom on y). `equalGaps` disagrees with it too: for a dragged C it does count A..C as C's own gap, through `neighborGaps(…, 'before')`. The gaps should be the union of both sides' neighbor gaps, which `distinctGaps` already dedupes.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/guides/alignment/spacing.pbt.test.ts (its oracle encodes the one-sided rule), docs/guide/content/reference/06-editing/11-placement-aids.md
- size: function
- cause: neighbor relation is not symmetric but only one side is walked
- confidence: likely

## matchSpacing and measureGaps misread a Bounds that is flipped or turned
- where: packages/guides/src/guides/alignment/spacing.ts:10 (lo / hi)
- scenario: `Bounds` is geom's `FramedRect`: it may carry `rotation` and `transform`, and a resize past the opposite edge leaves `width`/`height` negative (`positiveBox`'s doc in core's unionBounds.ts). `lo`/`hi` read x and x+width raw. `measureGaps([{x:10,y:0,width:-10,height:10},{x:30,y:0,width:10,height:10}], 'x')` answers a gap 0..30 instead of 10..30. With `{y:10,height:-10}` instead, `sharedRange` gets a reversed range and answers null, so the gap vanishes. A target with `rotation: Math.PI/2` is measured by its stored box, while `deriveAlignmentGuides` reads the same object by its drawn extent, so lines and gaps disagree on one target.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/spacing.ts (pass the box and targets through `axisAlignedBounds` on entry, or take a type that is a plain positive box)
- size: design
- cause: Bounds inputs not normalized
- confidence: sure

## deriveAlignmentGuides reads `page` raw, so a flipped page gives inverted spans and a turned one its stored edges
- where: packages/guides/src/guides/alignment/derive.ts:60 (deriveAlignmentGuides)
- scenario: `page: {x:100,y:100,width:-100,height:-100}` emits guides whose `span` is {min:100,max:0}. Merged with a sibling's line at the same offset spanning 20..40, the span comes out 20..40 instead of 0..100, because `merged` takes the least `min` and greatest `max`. The same box passed as a target is normalized by `visualBoundsViaDescriptor` and is right. The turned-page case was ruled out because `Bounds` "has no rotation", but that reason does not hold here: `Bounds` is exported from core's fitViewToBounds.ts as an alias of geom's `FramedRect`, and core assigns both `rotation` and `transform` to values of that type (`framedBounds`, `turnedBy`). A turned page is therefore valid typed input that is silently read by its stored edges.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/derive.ts (emit `axisAlignedBounds(opts.page)`), or packages/guides/src/guides/alignment/types.ts (type `page` as a plain rect)
- size: line
- cause: page skips the normalization targets get
- confidence: sure

## Inverting an add op's inverse loses the index the guide was added at
- where: packages/guides/src/guides/ops.ts:45 (addGuideOp)
- scenario: The store holds [a, b]. `add = createAddGuideOp(store, g, 0)`; apply it, apply `add.invert()` to undo, then apply `add.invert().invert()` to redo. The list becomes [a, b, g] instead of [g, a, b]. `add.invert()` is a fresh `createRemoveGuideOp(store, guide)`, whose un-applied inverse is `addGuideOp(store, guide, undefined, op)`, with no index. The remove direction handles this through `undoes` ("an inverse inverted again is that op"); the add direction passes nothing. A move between two ids has the same loss: `swap.invert().invert()`, taken without applying the first inverse, puts `to` at the end rather than where `from` stood, since its steps invert through the same path. The built-in history reapplies the original op on redo, so this reaches only callers that invert twice.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/ops.ts (let the remove op made by an add's `invert` carry that add as what it undoes)
- size: function
- cause: add's inverse does not remember the op it undoes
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

<!-- done: 6 findings, files read: 13 -->
