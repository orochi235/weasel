## `matchSpacing` can run the box into a sibling it stood clear of when both axes snap
- where: packages/guides/src/guides/alignment/spacing.ts:277 (matchSpacing)
- scenario: Box (0,0,10,10), tolerance 5. Targets: L (-20,0,10,10), T (0,-20,10,10), D (12,12,10,10), and far off R1 (300,300,10,10), R2 (324,300,10,10), R3 (300,324,10,10), which give a 14 gap on each axis. Each axis alone offers +4 (gap 10 → 14); D shares neither the box's row nor its column, so neither axis's `runsInto` sees it. The result is dx=4, dy=4, and the box lands at 4..14 on both axes, overlapping D (12..22) by 2 units. The combined placement is only rechecked with `equalGaps`, which still holds on both axes. An equal-spacing placement should never run a box into a sibling it stood clear of (docs/unruled.md, 2026-12-23), so one axis's snap should be dropped.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/sources/spacing.ts (`holds` asks only `equalGaps` too)
- size: function
- cause: collision checked per axis from the start position, never at the combined landing position
- confidence: sure

## `matchSpacing` drops both snaps when each undoes the other, though either alone is valid
- where: packages/guides/src/guides/alignment/spacing.ts:280 (matchSpacing)
- scenario: Box (0,0,10,10), tolerance 5. Targets: L (-20,-10,10,11), T (-10,-20,11,10), and far off R1 (300,300,10,10), R2 (324,300,10,10), R3 (300,324,10,10), which give a 14 gap on each axis. Each axis offers +4. With both applied, the box leaves L's row (L ends at y 1, the box starts at y 4) and T's column, so `keepX` and `keepY` are both false in the same pass and both snaps are nulled. The result is dx=0, dy=0 and no gaps, although dx=4 alone (or dy=4 alone) is a valid equal spacing in reach, and is what `moving: {x:'both', y:null}` returns. It should drop one and recheck the other.
- evidence: read
- severity: medium
- size: function
- cause: both axes are dropped at once from a check that assumed both were applied
- confidence: sure

## Equal spacing ignores the `rotation` and `transform` a `Bounds` carries
- where: packages/guides/src/guides/alignment/spacing.ts:10 (lo / hi, read by measureGaps and matchSpacing)
- scenario: `Bounds` is `FramedRect` (packages/core/src/core/viewport/fitViewToBounds.ts:4), which has optional `rotation` and `transform`; `drawnBoundsOf` and `framedBounds` return such boxes for turned nodes. `measureGaps([{x:0,y:0,width:100,height:10,rotation:Math.PI/2}, {x:150,y:0,width:10,height:10}], 'x')` answers a gap 100..150. The first box is drawn at x 45..55, so the gap is 55..150. `matchSpacing` then snaps to and marks gaps that are not on screen. `deriveAlignmentGuides` does axis-align its targets, so the two halves of the module read one box two ways. Either axis-align the inputs or take a plain `Rect`.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts, packages/guides/src/guides/alignment/types.ts
- size: design
- cause: parameter typed as a framed rect but read as an axis-aligned one
- confidence: sure

## `deriveAlignmentGuides` ignores a rotation its `page` type does accept
- where: packages/guides/src/guides/alignment/derive.ts:60 (deriveAlignmentGuides)
- scenario: The earlier ruling here rests on `Bounds` having no rotation. That is wrong for this commit: core's `Bounds` is `FramedRect as Bounds` (packages/core/src/core/viewport/fitViewToBounds.ts:4), `fitViewToBounds` documents "Bounds carrying a `rotation` or `transform`", and drawnBounds.ts assigns `rotation` and `transform` onto a `Bounds`. So `page: {x:0,y:0,width:200,height:100,rotation:Math.PI/2}` type-checks, and it emits x lines at 0/200 where the page is drawn at 50/150. Passed as a target, the same box gives 50/150. `emit(opts.page)` should go through `axisAlignedBounds`, or `page` should be typed `Rect` so a turned page is refused.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/derive.ts, packages/guides/src/guides/alignment/types.ts
- size: line
- cause: page typed as a framed rect but read as an axis-aligned one
- confidence: sure

## Boxes with a negative width or height are misread by equal spacing
- where: packages/guides/src/guides/alignment/spacing.ts:10 (lo / hi)
- scenario: A `Bounds` with a negative extent is the box it spans elsewhere in the kit (`axisAlignedBounds`, and `fitViewToBounds` by the 2026-12-24 ruling). Here `lo` is then greater than `hi`. `measureGaps([{x:10,y:0,width:-10,height:10}, {x:30,y:0,width:10,height:10}], 'x')` reads the first box's right edge as 0 and answers a gap 0..30 straight across the box; the real gap is 10..30. With a negative height, `sharedRange` treats the box as a zero-extent line (`a[1] - a[0] <= EPS`) and it falls out of its row altogether. `matchSpacing` does the same for its targets and for a `bounds` flipped by a resize past its opposite edge.
- evidence: read
- severity: low
- size: function
- cause: extents not normalized before reading edges
- confidence: sure

## A page box with a negative size gives guides an inverted span
- where: packages/guides/src/guides/alignment/derive.ts:39 (deriveAlignmentGuides, add)
- scenario: `deriveAlignmentGuides([], {page: {x:0, y:100, width:200, height:-100}})` emits x guides with `span: {min:100, max:0}`, because `page` skips the normalizing that targets get from `visualBoundsViaDescriptor`. Any union over that span then loses the page. A sibling at y 40..60 on the same line merges to `minOf(100,40)=40`, `maxOf(0,60)=60`, and `stretchSpan` for a box at 40..60 also answers 40..60, where 0..100 is right. The drawn line stops short of the page that produced it.
- evidence: read
- severity: low
- size: line
- cause: page box not normalized the way targets are
- confidence: sure

## A guide whose span has an infinite end is handed to the renderer with infinite coordinates
- where: packages/guides/src/guides/layer.ts:101 (createGuidesLayer draw)
- scenario: `{id:'g', axis:'x', offset:50, span:{min:0, max:Infinity}}` (a ray, or ±Infinity for a full line) fits `Guide`, and the default `extent: 'span'` projects the span end unclipped, so the path's coords contain `Infinity`, in the segment and in its end tick. A stroke of non-finite length cannot be tessellated as a line, so the on-screen part is not drawn properly. The span should be clipped to the canvas, as the span-less branch does by drawing 0..dims.height. The horizontal branch at line 110 does the same.
- evidence: read
- severity: low
- size: function
- cause: span ends not clipped to the canvas
- confidence: likely

## A dashed guide with a span turns solid when zoomed far in
- where: packages/guides/src/guides/layer.ts:101 (createGuidesLayer draw)
- scenario: `dash: [4, 2]` with a guide spanning 1000 world units, at a zoom above 300. The whole span is emitted in screen px (over 300,000 px) although only the canvas's height of it is visible. `dashPattern` reads a line cut into more than `MAX_DASH_RUNS` (100,000) runs as solid, so the guide loses its dash. Below that zoom, up to 100,000 runs are cut for a line showing a few hundred. A span-less guide beside it is clipped to the canvas and stays dashed.
- evidence: read
- severity: low
- size: function
- cause: span not clipped to the visible canvas
- confidence: likely

## Alignment lines closer than 0.001 world units merge, whatever the document's scale
- where: packages/guides/src/guides/alignment/derive.ts:13 (EPS, used by merged)
- scenario: In a scene in small units (normalized 0..1 coordinates, degrees), siblings with left edges at x 0.0100 and 0.0108 give one guide, at whichever was found first. At a zoom of 10,000 px per unit those edges are 8 px apart on screen, and the second sibling cannot be aligned to: a box snaps to the other's edge while the merged span claims both. The tolerance is an absolute world length with no option and no relation to the boxes' size or the view.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/derive.ts, packages/guides/src/guides/alignment/types.ts
- size: function
- cause: absolute world-unit epsilon
- confidence: sure

## Equal spacing counts gaps as equal when they differ by up to 0.001 world units, whatever their size
- where: packages/guides/src/guides/alignment/spacing.ts:212 (isSize)
- scenario: In a scene in small units, a snap to a 0.0100 gap also marks a 0.0108 gap elsewhere as equal, 8% off and 8 px apart at 10,000 px per unit. Gaps under 0.001 all count as equal to one another. `measureGaps` and `sameGap` in the same file tell these gaps apart (`EPS` 1e-6), so the module answers "same size" two ways.
- evidence: read
- severity: low
- size: line
- cause: absolute world-unit epsilon, looser than the file's own
- confidence: sure

## Inverting an unapplied add twice loses its index
- where: packages/guides/src/guides/ops.ts:44 (addGuideOp, invert)
- scenario: `createAddGuideOp(store, g, 0).invert().invert()`, before anything is applied and with no guide of `g`'s id held, should be the add at index 0. The first `invert()` returns `createRemoveGuideOp(store, guide)`, which knows neither the index nor the op it undoes, and its unapplied `invert()` is `addGuideOp(store, guide, undefined, op)`. Applying the result appends the guide at the end. The remove op passes itself as `undoes` for this round trip; the add op does not. The inverse of an applied two-id replace (`inverseOf`), inverted before it is applied, puts `to` at the end the same way.
- evidence: read
- severity: low
- size: function
- cause: the remove op built as an unapplied add's inverse has no link back to it
- confidence: sure

## `siblingBounds` throws for a selected container with more than about 125,000 children
- where: packages/guides/src/guides/alignment/sceneBounds.ts:105 (withDescendants)
- scenario: `siblingBounds(scene, [group])`, where `group` directly holds 130,000 nodes (an imported map or point cloud), runs `stack.push(...scene.childrenOf(id))`. This passes every child as an argument and throws `RangeError: Maximum call stack size exceeded`, the limit `minOf`'s own doc in packages/geom/src/scalar.ts names. Pushing in a loop avoids it.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/sceneBounds.ts, packages/guides/src/sources/targets.ts (same spread in excludedOf and scopeOf)
- size: line
- cause: unbounded spread into call arguments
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

<!-- done: 12 findings, files read: 13 -->
