## A trim cut exactly at a corner retains the old miter with the default seam
- where: packages/stroke/src/trim/clipWindow.ts:74 (clipWindow)
- scenario: Clip a butt-capped miter stroke of M0 0 L100 0 L100 100 to {end: 0.5} using the default seam. The miter's vertices all carry length 100 and the inclusive window still draws the miter at 100. Only the first segment and its butt end should show.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inclusive clip keeps join at zero-seam cut
- confidence: sure

## Clipped ribbons drop round and square dot subpaths at window boundaries
- where: packages/stroke/src/trim/clipWindow.ts:41 (clipWindow)
- scenario: For M-20 0 L-20 0 M0 0 L100 0 with a round cap, clip to {end: 0.5}. curveSpan starts at the nonzero line and the ribbon's margin cannot reach back across the gap to the dot, so the dot disappears. windowPolylines explicitly retains that boundary dot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: curve-span run range excludes boundary dots
- confidence: sure

## End geometry drops dotted dashes inside the overlap strip
- where: packages/stroke/src/trim/clipWindow.ts:118 (drawSpan)
- scenario: On M0 0 L100 0 with round caps, dash [0, 10], end {length: 20.5} and seam 1, the window ends at 19.5 and the end geometry must draw the dot at 20. Its measured piece has zero span, so expandPolyline is skipped and both capAt calls find no chord. The dot vanishes even though it is inside the trim.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-length pieces skipped during seam reconstruction
- confidence: sure

## Reconstructed cut caps vanish at large local coordinates
- where: packages/stroke/src/trim/clipWindow.ts:199 (capAt)
- scenario: Build a raw polygon with M and L commands, local coordinates [1e17, 0, 1.0001e17, 0], round caps and width 1e11. Clip to {end: 0.5} with seam 1e10. Adding or subtracting the unit tangent in x rounds to x, so makeSeg returns null and the reconstructed cap is lost. The cap tangent should be independent of the station's coordinate magnitude.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unit tangent lost to coordinate rounding
- confidence: sure

## A tapered corner changes join shape when it enters the trim overlap strip
- where: packages/stroke/src/trim/clipWindow.ts:118 (drawSpan)
- scenario: Use M0 0 L100 0 L100 100 with miter joins and vertex widths [10, 40, 40]. At end length 101 with seam 2, the shader excludes the join at 100 and drawSpan rebuilds it from lengths 97–101. The truncated incoming segment has a taper ratio below 1.5 and produces a miter. Tessellating the same trim retains the full incoming segment, whose ratio 4 forces a bevel. The miter flashes in as the trim approaches the corner.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/ribbon.ts
- size: design
- cause: overlap slicing changes the taper used to select the join
- confidence: sure

## A tiny terminal chord can crash trim end reconstruction
- where: packages/stroke/src/trim/clipWindow.ts:182 (sliced)
- scenario: Clip M0 0 L1 0 L1 0.0000000005 with {start: 0.5} and seam 1. The head overlap reaches the full endpoint and sliced asks stationAt for the arriving segment. The final chord is shorter than EPS, so stationAt returns null and sliced dereferences it. The tiny chord should not prevent the rest of the span from drawing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked nullable station on sub-EPS chord
- confidence: sure

## Replacing asymmetric widths with centered widths leaves the old offsets active
- where: packages/stroke/src/tessellate/vertexWidths.ts:79 (populatePolylineWidths)
- scenario: Call the exported populatePolylineWidths on an anchored line with [{left: 2, right: 8}, {left: 2, right: 8}], then call it on the same polyline with [10, 10]. The second call replaces widths but leaves offsets of 3, so the new centered widths still draw off-center.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: offsets only assigned when asymmetric
- confidence: sure

## An explicit closing anchor loses its width
- where: packages/stroke/src/tessellate/vertexWidths.ts:56 (populatePolylineWidths)
- scenario: On M0 0 L100 0 L100 100 L0 0 Z with widths [10, 10, 10, 30], extractPolylines drops the repeated point but retains its anchor as closeAnchor. Width population reads only the remaining points, and opened then copies the first width to the closing sample. The explicitly authored last segment therefore ends at width 10 even though its final anchor specifies 30. Trimming midway through that segment also gets the wrong interpolated width.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/windowPolylines.ts, packages/stroke/src/tessellate/expandPolyline.ts, packages/stroke/src/tessellate/dash.ts
- size: design
- cause: closing anchor preserved as metadata but omitted from width sampling
- confidence: sure

## Native trim output removes dot subpaths inside the visible window
- where: packages/stroke/src/trim/trimmedPath.ts:43 (trimmedPath)
- scenario: Export a round-capped stroke on M0 0 L100 0 M100 20 L100 20 M0 40 L100 40 with trim {start: 0.25, end: 0.75}. The middle run lies inside the window and windowPolylines preserves it as a dot. trimmedPath drops it for zero length, so SVG output loses visible ink.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: positive-length filter drops intentional zero-length runs
- confidence: sure

## The benchmark's own output prevents subsequent clean-commit attribution
- where: packages/stroke/src/wideStrokeUnion.bench.ts:43 (top-level benchmark)
- scenario: Run the benchmark twice from a clean unarmed checkout of the same commit. The first run appends to the tracked wideStrokeUnion.bench.runs.jsonl. The second sees that append in git status and records sha as null even though all benchmark inputs still correspond to HEAD.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tracked output included in source dirty check
- confidence: sure

## A snapped start inset shifts the measure of the entire clipped run
- where: packages/stroke/src/trim/clipRibbon.ts:138 (clipRibbon)
- scenario: Build a butt-capped ribbon for a raw open polygon with x coordinates [1000000, 1000010, 1000100], all y coordinates 0, and startInset 9.75. trimPolyline snaps the inset sample to the vertex at distance 10, but measured labels that point 9.75. A trim ending at length 50 then draws through x=1000050.25 instead of x=1000050. Every subsequent vertex is mislabeled by the same amount.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/trim.ts
- size: function
- cause: requested inset used as the station of a snapped point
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

<!-- done: 11 findings, files read: 10 -->
