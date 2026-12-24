## A cut that projects to a flattened endpoint leaves the endpoint untrimmed
- where: packages/stroke/src/trim/windowPolylines.ts:70 (windowPolylines)
- scenario: Flatten M0 0 Q-2 2 10 0 to one chord with tolerance 3 and trim off the first 0.1 units of arc length. The cut has negative x and positive y, so it projects to chord length 0. cutPolyline returns the original run and neither the ribbon nor the marker gets the exact cut point. The corresponding end-side case occurs with a control point beyond the endpoint. An actual curve cut should move the endpoint even when its chord projection is at the boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chord projection doubles as the test for whether an endpoint was cut
- confidence: sure

## A curve flattened to zero length ignores the trim entirely
- where: packages/stroke/src/trim/windowPolylines.ts:46 (windowPolylines)
- scenario: Flatten M0 0 Q0.1 0.1 0 0 to one chord at tolerance 1, then request the first quarter of its arc length. The authored curve has positive length and the exact trim endpoints differ. The flattened run has coincident endpoints, so this branch returns it unchanged. A butt stroke disappears and a round stroke becomes a dot, instead of drawing the straight piece between the exact cut points as the short-stretch path does for nonzero flattenings. The clip-window path also excludes this run from its short-stretch branch.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipWindow.ts
- size: function
- cause: flattened length alone classifies genuine curves as dots
- confidence: sure

## A trim exactly on a dotted dash deletes the boundary dot
- where: packages/stroke/src/trim/clipWindow.ts:217 (firstPieceAfter)
- scenario: Use M0 0 L100 0, width 4, round caps, dash [0, 10], and a trim starting at length 20. The regular dash splitter emits the dot at the new start. The clipped ribbon excludes length 20, then firstPieceAfter skips the piece ending at 20 even though it is the zero-length dash at the start of the requested window. The corresponding end cut loses its dot through the p0 >= b guard in drawSpan.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reconstruction rejects zero-length pieces on inclusive trim boundaries
- confidence: sure

## A short curve trim paints through dash gaps
- where: packages/stroke/src/trim/clipWindow.ts:207 (drawStretch)
- scenario: Use M0 0 Q-20 20 100 0 with flattenTolerance 30 and a thin butt stroke dashed [1, 20]. Trim between the arc lengths at curve parameters 0.02 and 0.12. Both points project to the start of the only chord, but the replacement stretch is more than one unit long. drawStretch finds ink at chord length zero and paints the entire stretch. The regular trim path dashes the replacement stretch, leaving the portion after the first unit blank.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a single dash membership test replaces dash splitting
- confidence: sure

## A trim can shift every downstream dash when the corrected phase is negative
- where: packages/stroke/src/trim/windowPolylines.ts:78 (windowPolylines)
- scenario: Flatten M0 0 Q0 30 10 0 L100 0 with tolerance 31 and trim its start at the arc length for t=0.1 of the quadratic. The cut projects to x=0.1, but its exact point is (0.1, 5.4). The first retained vertex is 10 units from the original start and more than 11 units from the new start. Preserving the dash at that vertex requires a negative starting phase, which the dash splitter supports. Clamping the phase to zero moves the pattern at that vertex and throughout the straight run that follows.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/ribbonWindow.ts
- size: function
- cause: phase correction clamps a valid signed offset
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

<!-- done: 5 findings, files read: 10 -->
