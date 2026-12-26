## Stroke outlines borrow the ribbon's metric for world-space marker outlines
- where: packages/stroke/src/strokeToPath.ts:115 (outlineOf)
- scenario: Outline a horizontal path with an arrow-open end marker and `metric: { p: 2, q: 0, r: 0.5 }` alone. The head's centerline is placed in path coordinates, but its round outline is expanded in the ribbon metric and mapped back, making the tip half as wide along X and twice as wide along Y. The documented metric option applies only to the ribbon.
- evidence: read
- severity: medium
- size: line
- cause: recursive marker outline inherits ribbon options
- confidence: sure

## The legacy ribbon metric measures world-space marker insets in the wrong space
- where: packages/stroke/src/strokeToPath.ts:103 (outlineOf)
- scenario: Outline `M0 0L100 0` with a width-2 butt stroke, a triangle-hollow end marker and `metric: { p: 2, q: 0, r: 0.5 }`. The head requires 8.5 path units of inset, but the bare number trims 8.5 metric units, or 4.25 path units. The ribbon reaches into the hollow head. The same option documents that a trim stays measured along the supplied path.
- evidence: read
- severity: medium
- size: line
- cause: world inset passed as a ribbon-space scalar
- confidence: sure

## A closed dashed path can join across an off gap at a repeated start coordinate
- where: packages/stroke/src/tessellate/dash.ts:315 (closeOut)
- scenario: Dash `M0 0L5 0L0 0L0 10L-5 10L-5 0Z` with `dash: [10, 10], dashOffset: 10, cap: 'butt', join: 'miter'`. The first 10 units are off, and the first visible dash starts on the second visit to (0,0). The final visible dash ends on the third visit there. The runs are joined by coordinate equality, adding a miter where both should end with butt caps.
- evidence: read
- severity: medium
- size: function
- cause: seam membership inferred from position alone
- confidence: sure

## Outline conversion fills gaps that the rendered round caps leave open near their edges
- where: packages/stroke/src/tessellate/dash.ts:280 (fills)
- scenario: Convert a straight width-20 line with round caps and `dash: [10, 1]` to a path. The first gap midpoint at x=10.5 has no ink at y=9.99 even with exact semicircular caps. The outline merges the runs because the gap is within `capsFill` and covers that point with a full-width quad. Normal stroke tessellation leaves the notch.
- evidence: read
- severity: low
- size: function
- cause: approximate cap coverage used as exact union coverage
- confidence: sure

## Round and square stroke caps intrude into the hollow triangle marker
- where: packages/stroke/src/strokeMarkerShapes.ts:132 (BUILTIN_MARKERS)
- scenario: Draw a horizontal width-8 stroke with `cap: 'round'` or `cap: 'square'` and `markerEnd: 'triangle-hollow'`. The inset puts the centerline end 34 units behind the anchor, at the center of the back bar. The back bar's inner edge is 32 units behind the anchor, but the cap reaches to 30 units behind the anchor, leaving visible stroke ink inside the hollow.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerInset.ts
- size: function
- cause: marker inset stops the centerline without accounting for cap reach
- confidence: sure

## Framed stroke outlines redraw rounded corners under anisotropic transforms
- where: packages/stroke/src/strokeToPath.ts:73 (strokeToPath)
- scenario: Outline a polygon with a rounded corner in path coordinates using `frame: [4, 0, 0, 1, 0, 0]`. The inverse transform scales the corner radius by the geometric mean, then tessellation rebuilds a circular corner in frame coordinates. Mapping the result back leaves the stroke centered on a different, stretched curve from the rounded corner on the supplied path.
- evidence: read
- severity: medium
- size: function
- cause: editable corner specifications transformed before geometry is resolved
- confidence: sure

## Reflecting a rect through a stroke frame moves its per-vertex widths to different corners
- where: packages/stroke/src/strokeToPath.ts:73 (strokeToPath)
- scenario: Convert a rect with vertex widths `[20, 2, 2, 2]` and `frame: [-1, 0, 0, 1, 0, 0]`. The inverse transform normalizes the reflected rectangle, so its first corner in frame coordinates maps back to the original top-right. The widest part appears there instead of at the original top-left anchor, because the width array stays in its original order.
- evidence: read
- severity: medium
- size: function
- cause: normalized rect reflection discards anchor order
- confidence: sure

## Files read

packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeSpaces.ts
packages/stroke/src/strokeToPath.bench.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 7 findings, files read: 9 -->
