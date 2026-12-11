## An inner/outer-aligned rect with a nib or vertexWidths is shifted by the uniform half width and reported as aligned, so its varying ribbon straddles the edge unclipped
- where: packages/stroke/src/tessellate/stroke.ts:121 (strokePolylines), packages/stroke/src/tessellate/stroke.ts:166 (ribbonAligns)
- scenario: `{ kind: 'rect', x: 0, y: 0, width: 100, height: 50 }` stroked `{ width: 10, align: 'inner', nib: { angle: 0, ratio: 0.2 } }`. `alignedStrokeRect` deflates the rect by 5 on every side, then `applyNib` makes the horizontal sides about 2 wide and the vertical ones 10 wide. The horizontal ribbons are centered 5 inside the edge with a half width of 1, leaving a 4-unit gap between ribbon and edge. `vertexWidths` wider than `width` push the ribbon past the edge to the outside instead. `ribbonAligns` returns true because it reads only `stroke.width`, so `pathPaint.ts:138` and `strokeToPath.ts:67` never cut the ribbon to its side. It should either not take the shifted-rect fast path when widths vary (and let the caller cut a centered ribbon), or shift each side by its own half width.
- evidence: read (alignedStrokeRectHolds checks only `align` and `width`; populateWidths runs after the shift)
- severity: medium
- fix: packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: fast path ignores per-point widths
- confidence: sure

## Under a stretching view a nib reads stroke direction in world for paths but in metric space for rects, so one nib draws differently on a rect and on the same outline as a polygon
- where: packages/stroke/src/tessellate/stroke.ts:136 (strokePolylines → populateWidths → applyNib)
- scenario: with a non-similarity transform (`metric` set, `q === 0`, say an x-stretch of 2), a rect's polylines are in `P` space when `applyNib` measures segment directions, while a polygon's are still in world. A 45° nib on a rect therefore gets different widths on its diagonal edges than the same nib on the identical polygon. The two paths should read the nib in the same space.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/nib.ts, packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: nib applied in whichever space points happen to be in
- confidence: likely

## When the outer edge sits across the path (offset past half width), the miter limit compares against a negative half width and every miter join turns into a bevel
- where: packages/stroke/src/tessellate/ribbon.ts:172 (emitJoin)
- scenario: per-point offsets make `neg = w/2 − o` negative (o > w/2) along both segments, and the turn puts the −n side outside. `halfAtCorner` is negative, so `miterLen > miterLimit * halfAtCorner` always holds and a 'miter' join is drawn as a bevel even at a shallow angle. The taper test also divides by `max(1e-9, min)` and gives a negative ratio. The test should measure against the edge's distance from the ribbon's middle (`(pos+neg)/2`), or its absolute value.
- evidence: read
- severity: low
- size: line
- cause: signed edge distance used as a length
- confidence: likely

## Files read
packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 3 findings, files read: 6 -->
