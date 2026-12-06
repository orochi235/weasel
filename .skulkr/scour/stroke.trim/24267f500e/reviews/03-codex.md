## Repopulating a polyline with centered widths leaves the old asymmetric offset
- where: packages/stroke/src/tessellate/vertexWidths.ts:79 (populatePolylineWidths)
- scenario: On a two-point polyline, populate both anchors with { left: 0, right: 8 }, then repopulate both with the numeric width 8. The new widths are centered, but the offsets still shift both edges 4 units to the right. If the second call also splits points with a scale, the old offset array is too short and the ribbon can contain NaN coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: old offsets survive a symmetric update
- confidence: sure

## A zero-seam cut keeps joins and dash caps at an endpoint that excludes their segment
- where: packages/stroke/src/trim/clipWindow.ts:56 (clipWindow)
- scenario: With the default seam of 0, cut a butt-capped miter stroke on M0 0 L50 0 L50 50 at end length 50. All of the join triangles are tagged at 50 and survive the inclusive clip, so the horizontal run ends with a protruding miter instead of a straight butt. Likewise, with dash [10, 10] and square caps, a start cut at 10 keeps the preceding dash's end cap even though the visible run starts in the gap.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipRibbon.ts
- size: design
- cause: the boundary includes whole decorations without regard to their adjoining segments
- confidence: sure

## Dotted strokes lose whole dots inside the replacement geometry
- where: packages/stroke/src/trim/clipWindow.ts:118 (drawSpan)
- scenario: Stroke a 100-unit horizontal line with round caps and dash [0, 10]. Trim from length 9 with seam 2. The dot at 10 is inside the visible trim, but the shader window now starts at 11. The replacement span finds the zero-length dash at 10, emits no segment, and both cap attempts return null because the piece has no positive-length chord. The dot should remain visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: end reconstruction ignores zero-length pieces
- confidence: sure

## A whole clip omits zero-length subpaths beside its first or last positive-length run
- where: packages/stroke/src/trim/clipWindow.ts:41 (clipWindow)
- scenario: Build a round-cap ribbon for M0 0 L0 0 M10 0 L100 0 and clip it with {}. The ribbon includes the dot at (0, 0), but the curve span starts on the second run and the gap excludes the dot. The CPU window explicitly includes adjacent zero-length runs when the trim reaches their boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip run bounds skip boundary dots
- confidence: sure

## A preceding long subpath can erase a short trim on the next subpath
- where: packages/stroke/src/trim/clipRibbon.ts:145 (clipRibbon)
- scenario: Build a butt-cap ribbon for M0 0 L67108864 0 M0 10 L8 10 and use the default seam with trim ending at length 67108865. The second run begins at ribbon length 67112960, where Float32 spacing is 8. The shader receives the same end bound as the second run's start and clips away its one-unit visible span, even though the coordinates near the second run retain that unit.
- evidence: read
- severity: low
- fix: packages/stroke/src/trim/clipWindow.ts, packages/renderer/src/draw/clippedTrim.ts
- size: design
- cause: global Float32 trim lengths lose local precision
- confidence: sure

## Native trimmed paths drop drawable zero-length subpaths inside the window
- where: packages/stroke/src/trim/trimmedPath.ts:43 (trimmedPath)
- scenario: Export M0 0 L20 0 M30 20 L30 20 M40 0 L60 0 to SVG with a round cap and trim from 0.25 to 0.75. The CPU window includes the middle run and draws a dot at (30, 20). The exported path skips the run because its length is zero, so the dot disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drawable zero-length runs are discarded
- confidence: sure

## Opening a direction-split loop puts the closing anchor on an unused zero-length edge
- where: packages/stroke/src/trim/windowPolylines.ts:119 (opened)
- scenario: Give M0 0 L40 0 L40 40 L0 0 Z different vertex colors at the first and explicitly repeated last anchors, add a nib, and trim away the first edge. Nib processing has already added a coincident closing point carrying the first anchor. Opening the loop appends the last anchor only after that point, so the approaching edge interpolates to the first color and the last anchor lands on an edge that is discarded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the closing anchor is appended after an existing seam point
- confidence: sure

## Files read

packages/stroke/src/tessellate/vertexWidths.ts
packages/stroke/src/test-seams.ts
packages/stroke/src/trim/clipRibbon.ts
packages/stroke/src/trim/clipWindow.ts
packages/stroke/src/trim/resolveTrim.ts
packages/stroke/src/trim/trimPathEnds.ts
packages/stroke/src/trim/trimSpan.ts
packages/stroke/src/trim/trimmedPath.ts
packages/stroke/src/trim/windowPolylines.ts
packages/stroke/src/wideStrokeUnion.bench.ts

<!-- done: 7 findings, files read: 10 -->
