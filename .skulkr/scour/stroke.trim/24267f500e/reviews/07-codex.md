## Shader clipping drops dash dots exactly at a trim boundary
- where: packages/stroke/src/trim/clipWindow.ts:176 (drawSpan), packages/stroke/src/trim/clipWindow.ts:217 (firstPieceAfter)
- scenario: Stroke `M0 0 L100 0` with round caps and dash `[0, 10]`, then trim from length 20 to length 40. The dash walker emits dots at both window endpoints when tessellating the cut line. The shader bounds exclude both endpoint stations. The replacement geometry skips the dot at 20 in the binary search and stops before the dot at 40 because its start equals the upper bound. Only the interior dot survives.
- evidence: read
- severity: medium
- size: function
- cause: exclusive piece selection also excludes zero-length dashes from the replacement geometry
- confidence: sure

## An inset on a retraced line can shift the entire shader length range
- where: packages/stroke/src/trim/clipRibbon.ts:179 (runStart)
- scenario: Use `M0 0 L100 0 L20 0 L20 50` with a start inset of 20. The shortened line starts at (20, 0) on its outgoing chord, at station 20. The same coordinate is a later vertex at station 180, so every vertex in the shortened ribbon gets measured from 180 instead. A trim ending at length 100 clips the whole ribbon away, even though the outgoing chord from x=20 to x=100 should remain visible.
- evidence: read
- severity: medium
- size: function
- cause: coordinate matching accepts vertices arbitrarily far from the requested inset
- confidence: sure

## A partial curve is treated as uncut when its endpoint projects past the last chord
- where: packages/stroke/src/trim/windowPolylines.ts:70 (windowPolylines)
- scenario: Take the single-chord flattening from (0, 0) to (100, 0) of `M0 0 Q120 20 100 0` at a coarse tolerance. Cut from the start to curve parameter 0.9. The true endpoint is (102.6, 3.6), but its chord projection clamps to length 100. The cut returns the input polyline and skips the endpoint replacement, leaving the stroke and marker at (100, 0).
- evidence: read
- severity: medium
- size: function
- cause: flattened station equality is used to decide whether a curve was cut
- confidence: sure

## Trimming a curve whose flattening has zero length returns the uncut dot
- where: packages/stroke/src/trim/windowPolylines.ts:49 (windowPolylines), packages/stroke/src/trim/clipWindow.ts:70 (clipWindow)
- scenario: Flatten `M0 0 Q0 4 0 0` at a coarse tolerance that keeps only the two coincident endpoints. A trim from parameter 0.1 to 0.5 has distinct positions at y=0.72 and y=2 even though both flattened stations are zero. The polyline path returns the original dot, and the shader path bypasses its short-stretch reconstruction and retains the uncut ribbon. The visible piece should connect the two distinct cut points.
- evidence: read
- severity: medium
- size: function
- cause: zero flattened length is treated as proof that the authored run is a dot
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

<!-- done: 4 findings, files read: 10 -->
