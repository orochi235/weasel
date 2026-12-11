## An inner/outer-aligned rect with a nib or `vertexWidths` is shifted by the uniform width, so its stroke misses the rect's edge
- where: packages/stroke/src/tessellate/stroke.ts:128 (strokePolylines), packages/stroke/src/tessellate/stroke.ts:166 (ribbonAligns)
- scenario: rect `{ x: 0, y: 0, width: 100, height: 50 }`, stroke `{ width: 10, align: 'inner', nib: { angle: 0, ratio: 0.2 } }`. `alignedStrokeRect(workingPath, align, width)` moves every edge inward by `width / 2` = 5. Then `populateWidths` → `applyNib` sets each point's width per segment direction: the horizontal edges get 10 · 0.2 = 2. The top and bottom ribbons cover 4..6 instead of 0..2, which leaves a 4-unit gap between the stroke and the rect's edge. `vertexWidths` do the same: entries of 4 and 16 on a `width: 10` inner rect give per-anchor bands that fall short of the edge or cross outside it. `ribbonAligns` still returns true, so pathPaint.ts:138 and strokeToPath.ts:67 skip the cut-to-side fallback that would make it right. (That fallback already doubles `vertexWidths`, so non-rect paths handle these strokes correctly.) The result should match what the cut fallback draws.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: aligned-rect fast path assumes a uniform width; ribbonAligns ignores nib/vertexWidths
- confidence: sure

## Under a stretching view a nib reads its direction in world for a polygon but in the metric's space for a rect
- where: packages/stroke/src/tessellate/nib.ts:36 (applyNib), called from packages/stroke/src/tessellate/stroke.ts:141 (strokePolylines)
- scenario: a `{ px }`-width stroke with a `nib` (angle 45°, ratio 0.2) drawn under a view with a non-uniform scale, such as sx = 4, sy = 1, so `opts.metric` is set. For a `kind: 'rect'` path the polylines are flattened in the metric's space (`rectInMetric`), so `applyNib` measures each segment's direction where lengths and angles match the screen. For a polygon tracing the same rectangle, the polylines are still world points when `populateWidths` runs. `applyNib` measures world directions, and those differ from screen directions under the stretch. The two shapes get different thick/thin edges. The polygon's are wrong for a nib whose `angle` is a screen angle ("counterclockwise on a y-down screen"). The nib's direction should come from the metric's space in both cases, e.g. map each tangent through `P` before calling `scale`.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/nib.ts, packages/stroke/src/tessellate/vertexWidths.ts
- size: function
- cause: nib factor computed in the points' space, which is world for polygons and metric for rects
- confidence: likely

## The varying-width bevel test checks taper within a segment, but `varyingWidthJoinThreshold` documents a ratio between adjacent segments
- where: packages/stroke/src/tessellate/ribbon.ts:163 (emitJoin)
- scenario: `vertexWidths` [2, 2, 10, 10] on a 4-point open polyline with `join: 'miter'`. At point 1, segment 0 is 2 wide and segment 1 starts 2 wide, so the adjacent widths match. paint.ts:227/233 says a join is forced to bevel only when the "widths differ" across it, so this join should miter. The code forces a bevel because segment 1 tapers 5× along its length (`taperB`). The reverse also happens: a nib-split corner where segment a is 2 wide and segment b is 10 wide, each uniform, keeps its miter or round join, though the documented rule says bevel. The code and the `Stroke` docs give two different answers to "when does a join fall back to bevel"; one of them has to change.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/ribbon.ts, packages/paint/src/paint.ts
- size: line
- cause: doc describes cross-corner ratio, code measures per-segment taper
- confidence: sure

## A NaN nib `ratio` or `angle` turns every width, and so every vertex, into NaN
- where: packages/stroke/src/tessellate/nib.ts:13 (nibWidthScale)
- scenario: `nib: { angle: 0, ratio: NaN }`, from a cleared number field or an unparsable imported attribute. `Math.min(1, Math.max(0, NaN))` is NaN, so the scale returns NaN for every direction. `applyNib` writes NaN widths, and the ribbon's vertices are all NaN, so the stroke disappears and its bounds are poisoned. The clamp reads as if it bounds the ratio, but NaN passes straight through. A non-finite ratio should fall back to a default, such as 1 (round), as `widthHasInk` already does for widths.
- evidence: read
- severity: low
- size: line
- cause: Math.min/Math.max clamp passes NaN through
- confidence: sure

## Files read
packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 4 findings, files read: 6 -->
