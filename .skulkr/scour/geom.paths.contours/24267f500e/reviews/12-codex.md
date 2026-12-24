## An outline anchor on a spine corner bypasses the corner join
- where: packages/geom/src/paths/bendWarp.ts:113 (cutsOf)
- scenario: Bend an open outline with successive vertices (0,10), (50,10), (100,10) along the right-angle spine (0,0), (50,0), (50,50), using baseline 0 on a shape with a second subpath at y=0. The first segment's final sample uses one frame at station 50, while its preceding samples approach on the other leg. The fitter draws across that jump. Removing the collinear middle anchor makes the same station an interior cut and produces a corner join.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/bendAlongPath.ts
- size: design
- cause: endpoint breaks dropped before contour assembly
- confidence: sure

## A curve can cross a spine corner twice between consecutive samples
- where: packages/geom/src/paths/bendWarp.ts:116 (cutsOf)
- scenario: With natural fit and tolerance 1, use a horizontal quadratic whose x coordinate is 50.01 − 4(t − 0.6)² at y=10, plus a separate line starting at (0,0) to set the shape's origin and top baseline. Bend it around a right-angle spine with a corner at station 50. The quadratic's short control polygon gives four sampling intervals. Its stations at t=0.5 and 0.75 are both below 50, but it reaches 50.01 between them. Neither crossing is cut, so the fit misses the excursion onto the next frame entirely. The frame change moves the offset point by about 14 units for a baseline of 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: break search assumes station is monotone between uniform samples
- confidence: sure

## A distant boundary can reverse the detected outside of a thin contour
- where: packages/geom/src/paths/contourSides.ts:96 (filledSideAt)
- scenario: In growRegion, take a clockwise rectangle spanning x=0 to 100 and y=0 to 0.0004, plus a separate clockwise rectangle spanning x=40 to 60 and y=−0.02 to −0.005. At the first rectangle's top midpoint the 0.01 probe hits only the other rectangle, and the 0.001 pair misses both. The function commits to the first result before reaching 0.0001, where only the first rectangle is filled. The top edge is classified as growing into its own fill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: an inconclusive probe confirms a farther probe
- confidence: sure

## Rounded paths built without an origin can report bounds near the wrong location
- where: packages/geom/src/paths/bounds.ts:81 (drawnBoundsOf)
- scenario: Build a square at (20000,20000) using setOrigin(0,0), then attach a radius-2 bevel to one vertex and ask for its bounds. Corner expansion builds a fresh path and automatically picks an origin near the square. drawnBoundsOf reads the expanded local coordinates but adds the original path's absent origin, so both bounds coordinates are displaced by the expansion's origin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: expanded coordinates paired with the input origin
- confidence: sure

## Bending drops strokeable dots from the shape
- where: packages/geom/src/paths/bendAlongPath.ts:46 (bendAlongPath)
- scenario: Bend a path containing an ordinary outline and a separate round-capped dot encoded as M20 10 L20 10 along a straight horizontal spine. Contour decoding drops the dot, so the output loses it even on a straight spine where its warped position is well defined. With only the dot as input, the function returns null. Keeping dots in decoding also requires preserving a drawing command when every fitted sample coincides.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero-length drawing contours discarded by decoding and fitting
- confidence: sure

## Files read

packages/geom/src/paths/arcRun.ts
packages/geom/src/paths/bendAlongPath.ts
packages/geom/src/paths/bendSegment.ts
packages/geom/src/paths/bendWarp.ts
packages/geom/src/paths/bounds.ts
packages/geom/src/paths/boundsOfPaths.ts
packages/geom/src/paths/boxPairs.ts
packages/geom/src/paths/builder.ts
packages/geom/src/paths/compose.ts
packages/geom/src/paths/contourSamples.ts
packages/geom/src/paths/contourSides.ts
packages/geom/src/paths/cornerCarry.ts
packages/geom/src/paths/cornerOffset.ts
packages/geom/src/paths/cornerRestore.ts
packages/geom/src/paths/cornerSegments.ts

<!-- done: 5 findings, files read: 15 -->
