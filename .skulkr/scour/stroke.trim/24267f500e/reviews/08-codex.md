## An end-only inset mismeasures a ribbon that returns to its start
- where: packages/stroke/src/trim/clipRibbon.ts:179 (runStart)
- scenario: Build a clip ribbon for `M0 0 L100 0 L0 0 L0 100` with endInset 10 and the default startInset 0. The shortened run still starts at length 0, but runStart skips the first point and matches the return to (0, 0) at length 200. A trim ending at length 50 rejects the entire ribbon and finds no piece from which to build its cut end, so the first 50 units disappear.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipRibbon.ts
- size: function
- cause: spatial matching without a distance bound
- confidence: sure

## A round dash cap disappears when a zero-seam trim starts at the dash
- where: packages/stroke/src/trim/clipWindow.ts:180 (drawSpan)
- scenario: Stroke a 100-unit line with dash [10, 10] and round caps, then call clipWindow with start { length: 20 } and its default seam of 0. The shader excludes length 20, including the entire start cap of the second dash. The replacement span is [20, 20] and stops at that dash before emitting its cap. The CPU stroke starts on that dash and draws its round cap.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipWindow.ts
- size: function
- cause: the span scan excludes a piece starting on a head cut
- confidence: sure

## A trim drops zero-length dashes exactly at its boundaries
- where: packages/stroke/src/trim/clipWindow.ts:212 (firstPieceAfter)
- scenario: Stroke a 100-unit line with dash [0, 10] and round caps and clip it from length 20 to length 60 with seam 1. The ribbon excludes the dots centered at 20 and 60. The head reconstruction skips the dot whose end equals 20, and the tail reconstruction stops before the dot whose start equals 60. The CPU dash walk draws the dots at both boundaries.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipWindow.ts
- size: function
- cause: strict overlap checks reject point pieces at inclusive cut endpoints
- confidence: sure

## A cut inside a flattened reversal includes a dot outside the trim
- where: packages/stroke/src/trim/windowPolylines.ts:40 (windowPolylines)
- scenario: With flattenTolerance 5 and round caps, trim `M0 0 L0 0 M40 40 Q36 40 80 40` from absolute length 0.1 to its end. The cut lies in the second subpath's initial reversal and projects to length zero on its flattened chord. Both ribbon paths treat that projection as the start of the subpath and include the preceding dot, although its authored length 0 is outside the trim. The native path uses authored lengths and excludes it.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipWindow.ts
- size: function
- cause: projected chord length used for authored run boundary membership
- confidence: sure

## A curve flattened to a point is drawn as an untrimmed dot
- where: packages/stroke/src/trim/windowPolylines.ts:49 (windowPolylines)
- scenario: Flatten `M0 0 Q0 4 0 0` with tolerance 5 and a butt stroke, then trim the first quarter of the curve. The flattened chord has zero length even though the curve travels out and back. The CPU window returns the coincident original points and the clipped window keeps the zero-length ribbon, so both lose the visible segment from (0, 0) to (0, 1) that the short-stretch path could build.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipWindow.ts
- size: function
- cause: subpath classified as a dot from flattened length alone
- confidence: likely

## Moving only a trim's end changes its dash phase at the fixed start
- where: packages/stroke/src/trim/windowPolylines.ts:77 (windowPolylines)
- scenario: Flatten `M0 0 Q50 4 100 0` to a single chord and hold a dashed trim's start at the curve midpoint. As its tail moves from near the start of the visible run toward the original endpoint, q[2] is the temporary tail on the chord. The head phase varies with the distance from that moving point to the fixed off-chord head, so dashes shift at the fixed start. The phase should use a fixed reference on the untrimmed chord.
- evidence: read
- severity: medium
- size: function
- cause: phase recalibration uses a moving synthetic endpoint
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
