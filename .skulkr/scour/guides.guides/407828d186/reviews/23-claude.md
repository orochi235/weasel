## `matchSpacing` snapping both axes can run the box into a target diagonal to it
- where: packages/guides/src/guides/alignment/spacing.ts:273 (matchSpacing)
- scenario: `runsInto` checks each axis's placement with the other axis unmoved, and the re-check after both snaps asks only `equalGaps`. Box {0,0,10,10}, tolerance 5; targets L {-26,0,10,10}, T {0,-26,10,10}, D {12,12,10,10}, an x pair 20 apart {400,400,10,10},{430,400,10,10}, and a y pair 20 apart {300,300,10,10},{300,330,10,10}. x offers +4 (20 from L), y offers +4 (20 from T); D shares neither the box's row nor its column at the start, so neither offer sees it. Both equal gaps still hold at (4,4), so the result is dx=4, dy=4 and the box lands 4..14, overlapping D at 12..14 on both axes, though it started clear of it. The ruling (docs/unruled.md, D19) and `spacingOffers`' doc say an equal-spacing placement never runs the box into a target it stood clear of. One axis's snap should be dropped. `spacingSnapSource`'s `holds` re-checks only `equalGaps` too.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/sources/spacing.ts
- size: function
- cause: collision checked per axis, never at the combined landing
- confidence: sure

## `matchSpacing` drops both snaps when each undoes the other, though either alone holds
- where: packages/guides/src/guides/alignment/spacing.ts:280 (matchSpacing)
- scenario: Box {0,0,10,10}, tolerance 5; targets L {-26,-8,10,10}, T {-8,-26,10,10}, and pairs 20 apart far away, an x pair {400,400,10,10},{430,400,10,10} and a y pair {300,300,10,10},{300,330,10,10}. x offers +4 (20 from L) and y offers +4 (20 from T). With both applied the box is at (4,4): it no longer shares L's rows (-8..2) or T's columns (-8..2), so `keepX` and `keepY` are both false in the same pass and both are set to null. The result is dx=0, dy=0 and no gaps. With only one dropped, the other is a valid equal-spacing snap in tolerance, and is what a call with the other axis `null` returns. A diagonal near-miss therefore gets no snap at all.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: both failing axes nulled at once instead of one, then re-checked
- confidence: sure

## Equal spacing reads a turned or flipped `Bounds` raw, where `deriveAlignmentGuides` reads the box it covers
- where: packages/guides/src/guides/alignment/spacing.ts:11 (lo / hi, used by measureGaps and matchSpacing)
- scenario: `Bounds` may carry `rotation`/`transform`, and a negative width or height is the flip a bare box carries (`positiveBox`). `measureGaps([{x:10,y:0,width:-10,height:10},{x:30,y:0,width:10,height:10}],'x')` takes lo=10, hi=0 for the first box and reports a gap 0..30 (30) where the boxes stand 10..30 (20) apart. A 100×10 target with `rotation: Math.PI/2` is measured as 100 wide. The same boxes passed to `deriveAlignmentGuides` go through `visualBoundsViaDescriptor` and give the drawn edges, so alignment and spacing disagree about where one target is. `matchSpacing`'s own `bounds` is read raw as well, so its snap and markers are wrong for such a box.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts (axis-align the public functions' inputs, or take a type with no rotation)
- size: function
- cause: inputs not axis-aligned or normalized
- confidence: sure

## `deriveAlignmentGuides` reads `page` raw, so a turned or flipped page box gives wrong lines or a reversed span
- where: packages/guides/src/guides/alignment/derive.ts:62 (deriveAlignmentGuides)
- scenario: targets are carried through `visualBoundsViaDescriptor`, but `opts.page` is emitted as given. `page: {x:0,y:100,width:200,height:-100}` with no targets gives x guides with `span: {min:100, max:0}`; merged with a sibling's line at the same offset spanning 20..50, the span is 20..50 rather than 0..100, so the page's extent is lost. A `page` with a `rotation` (a turned page's `Bounds`) offers its unturned edges, where a target with the same box offers its drawn ones.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/derive.ts
- size: line
- cause: page box not axis-aligned as targets are
- confidence: sure

## Inverting a guide op's inverse before it is applied loses the guide's index
- where: packages/guides/src/guides/ops.ts:122 (createRemoveGuideOp invert; also inverseOf, line 95)
- scenario: store holds [b, c]. `const add = createAddGuideOp(store, a, 0)`; apply it, giving [a, b, c]; take `redo = add.invert().invert()`; then undo with `add.invert().apply(null)` and apply `redo`. The inner remove op was never applied, so its inverse is `addGuideOp(store, guide, undefined, op)`, and `a` goes in at the end: [b, c, a] rather than [a, b, c]. The same happens for a replace between two ids: `op.invert().invert()` on an applied swap inverts two unapplied undo steps, whose add has no index, so the moved guide lands at the end rather than where `from` stood. The remove→add direction already carries `undoes` so that a double inverse is the original op; the add→remove direction and `inverseOf` do not.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/ops.ts
- size: function
- cause: unapplied inverse does not remember the op it undoes
- confidence: sure

## A guide whose span is open-ended (`±Infinity`) is given to the renderer with infinite coordinates
- where: packages/guides/src/guides/layer.ts:105 (createGuidesLayer draw)
- scenario: `{ id:'g', axis:'x', offset:50, span:{ min:0, max:Infinity } }`, a line running from the top edge on down, is valid for `Guide.span`. The layer projects `max` to screen y = Infinity and passes it to `tickedSegment`, which writes Infinity into the path's coords, both for the segment and for the far tick. The segment has no finite length to stroke, so it cannot draw as the visible half-line it describes. The end should be clipped to the canvas (with `lineWidth`/tick to spare) and its tick left out.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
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

<!-- done: 6 findings, files read: 13 -->
