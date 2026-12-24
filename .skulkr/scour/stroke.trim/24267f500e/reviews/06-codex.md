## A trim drops zero-length dashes exactly on its cut
- where: packages/stroke/src/trim/clipWindow.ts:177 (drawSpan)
- scenario: Stroke a 100-unit straight line with round caps and dash pattern [0, 10], then trim to lengths 20 through 80. The tessellator emits a dot at each endpoint. The clipped ribbon excludes their stations from the shader range, while the end rebuild skips the dot at 20 in firstPieceAfter and breaks before the dot at 80.
- evidence: read
- severity: medium
- size: function
- cause: positive-length overlap tests also reject point dashes at inclusive cut endpoints
- confidence: sure

## A cut at a dash start loses its round or square cap with the default seam
- where: packages/stroke/src/trim/clipWindow.ts:180 (drawSpan)
- scenario: Call clipWindow without a seam on a 100-unit line with dash [10, 10], round caps and a trim starting at length 20. The window excludes the cached cap at length 20. The start rebuild has a = b = 20 and breaks on the dash starting there, leaving a flat end where the tessellator draws a round cap.
- evidence: read
- severity: medium
- size: function
- cause: empty seam slice skips a cap at the piece's first station
- confidence: sure

## A curve cut that projects to the first point leaves the exact start uncut
- where: packages/stroke/src/trim/windowPolylines.ts:70 (windowPolylines)
- scenario: Flatten M0 0 Q-1 1 100 0 to one chord using a coarse tolerance, then trim from a curve parameter near 0, such as 0.005, through the end. The curve start of the trim has negative x and positive y, so it projects to chord length 0. cutPolyline returns the input, and the visible stroke starts at (0, 0) instead of the trim's exact curve point. The same endpoint guard drops an exact end cut when a curve overshoots its final chord endpoint.
- evidence: read
- severity: medium
- size: function
- cause: projected chord bounds stand in for authored curve bounds when replacing endpoints
- confidence: sure

## Revisited coordinates can shift the clipped ribbon's inset measure
- where: packages/stroke/src/trim/clipRibbon.ts:186 (runStart)
- scenario: On M0 0 L100 0 L100 100 L50 0 L0 100, build a ribbon with a start inset of 50. The actual inset lands at (50, 0) inside the first segment. runStart instead finds the later authored vertex at (50, 0) and labels the entire ribbon from that later length. A trim ending at length 80 then clips away the visible shaft that should extend from x=50 to x=80.
- evidence: read
- severity: medium
- size: function
- cause: an unrestricted coordinate match is treated as proof the inset snapped to a vertex
- confidence: sure

## A nonzero trimmed curve flattened to a point is treated as a dot
- where: packages/stroke/src/trim/windowPolylines.ts:49 (windowPolylines)
- scenario: With coarse flattening, M0 0 Q1 0 0 0 can flatten to two coincident points. Trim from 0 to one quarter of its arc length. The window keeps the untouched coincident samples, so a butt stroke draws nothing even though the exact cuts have different coordinates and the short-stretch rule would produce a segment. The clip path also bypasses the short-stretch fallback when the flattened length is zero.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/windowPolylines.ts, packages/stroke/src/trim/clipWindow.ts
- size: function
- cause: flattened length is used to distinguish a true dot from a collapsed curve
- confidence: sure

## Width interpolation reads the first width for every unannotated point
- where: packages/stroke/src/tessellate/vertexWidths.ts:27 (populatePolylineWidths)
- scenario: Use the exported helper on a straight Polyline with points [0, 0, 100, 0], closed false, and vertex widths [4, 12]. The documented Polyline convention makes each unannotated point its own anchor. The helper fills widths [4, 4], preventing the expected taper to 12.
- evidence: read
- severity: medium
- size: line
- cause: default anchor arrays contain zeros instead of point indices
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

<!-- done: 6 findings, files read: 10 -->
