## Tangent snapping misses a tangent through a cubic inflection
- where: packages/geom/src/snap/segmentFeatures.ts:50 (rootsOn)
- scenario: Draw the cubic parametrized by x = 100t, y = 100(t − 0.4)³ and seek a tangent from (0, 0). The horizontal tangent at t = 0.4 gives a double root of the cross product. It lies between samples and the cross product keeps the same sign across it, so the tangent is omitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-grid sign-change root isolation
- confidence: sure

## Open ellipse projection does work proportional to the reciprocal arc sweep
- where: packages/geom/src/track/ellipse.ts:69 (lengthTable)
- scenario: Project a pointer near the bottom of an ellipse onto a 0.001° arc around its top with open nearest. The projected offset is about half a turn from the start. Converting it to a fraction loops over roughly 23 million Simpson panels for one projection, even for a screen-sized ellipse.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: extrapolation uses panel width from the original sweep
- confidence: sure

## Open path projection ignores an end extension when the finite foot is interior
- where: packages/geom/src/track/path.ts:39 (pathShape.nearest)
- scenario: On M 0 0 L 10 0 L 10 10 L -20 10, query (-11, 0) with open nearest. The function returns the interior foot (-11, 10) on the last segment. The straight extension of the first segment passes through the query at f = -11/50.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projects onto an end ray only when the finite foot is that endpoint
- confidence: sure

## SVG rendering connects separate strokes after slicing a path track
- where: packages/geom/src/track/slice.ts:23 (trackSlice)
- scenario: Slice a track over M 0 0 L 10 0 M 50 0 L 60 0 from 0.25 to 0.75 and pass the slice to trackShapeD. The slice retains the path kind but loses the metadata that lets the serializer emit a new M at the pen lift. The resulting polyline connects the strokes across the 40-pixel gap.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/pathData.ts
- size: design
- cause: lift lookup discards the path shape's measurement
- confidence: sure

## Track-order placement starts at the high end of a descending run
- where: packages/geom/src/track/place.ts:108 (placeAlongRun)
- scenario: Run a left-to-right line with from=1 and to=0 and lay items with order='track' and align='start'. The run already reads from the low shape fraction, but reversed is true because it swaps the supplied endpoints. Placement mirrors again and puts the first item against the line's high end.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint swap flag used as direction relative to shape
- confidence: sure

## Nearest on a shifted track can return the wrong subpath
- where: packages/geom/src/track/shift.ts:92 (shiftTrack.nearest)
- scenario: Shift M 0 0 L 10 0 M 20 10 L 30 10 by 10 pixels along its normals and query (16, 0). The base track is nearer its first stroke, so the shifted result is on the stroke at y=-10, over 11 pixels away. The shifted second stroke begins at (20, 0) and comes within 4 pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: searches the unshifted geometry
- confidence: sure

## Shifting a multi-stroke track counts pen-up travel in its length
- where: packages/geom/src/track/shift.ts:42 (shiftTrack)
- scenario: Shift M 0 0 L 10 0 M 50 0 L 60 0 by 5 pixels. The two 10-pixel strokes translate equally, so the track still has 20 pixels of drawable length. The sampled length is 60 because one chord crosses the pen lift. Placement by distance uses the inflated length.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts
- size: design
- cause: length table joins samples across discontinuities
- confidence: sure

## A nearest fraction at a pen lift can address the other stroke
- where: packages/geom/src/track/path.ts:34 (pathShape.nearest)
- scenario: Query (50, 0) on M 0 0 L 10 0 M 50 0 L 60 0. nearest returns f=0.5 and distance=0 for the left end of the second stroke. at(0.5) reads the first stroke's right end (10, 0), so snapping by the returned fraction lands 40 pixels away.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathMeasure.ts
- size: design
- cause: a shared station has two positions but the fraction carries no side
- confidence: sure

## The JSON replacer can mistake user data for an encoded array on reload
- where: packages/geom/src/typedArrayJson.ts:170 (typedArrayReplacerWrapping)
- scenario: Save an ordinary record {__ta:'u8', data:{toJSON(){return [1, 2]}}} with the replacer, then revive the parsed result. Collision detection sees an object for data and skips wrapping. JSON writes the child as an array, so revival turns the whole record into a Uint8Array and loses the record shape. The recursive tagTypedArrays path escapes this same input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collision check precedes child JSON conversion
- confidence: sure

## Recursive typed-array tagging erases boxed scalar values
- where: packages/geom/src/typedArrayJson.ts:145 (tagAt)
- scenario: Call tagTypedArrays on a record containing Object(42) and a Float32Array to save it as JSON. JSON.stringify ordinarily writes the boxed number as 42, and the replacer API preserves that. Recursive tagging copies the box's empty enumerable keys and saves {} in its place.
- evidence: read
- severity: low
- fix:
- size: function
- cause: every non-array object is serialized as enumerable properties
- confidence: sure

## Uniform Catmull–Rom moves between two identical consecutive anchors
- where: packages/geom/src/spline/catmullRom.ts:41 (segmentSampleAt)
- scenario: Sample a uniform spline with anchors (10, 0), (0, 0), (0, 0), (10, 0), using two samples per segment. The coincident-anchor span should take the documented degeneracy fallback but gets an interior point at (-1.25, 0), leaving and retracing a spur. With alpha=0 the central knot increment is 1 even for zero distance, so the fallback is skipped.
- evidence: read
- severity: low
- fix:
- size: line
- cause: detects coincident points through knot distance after exponentiation
- confidence: sure

## Files read

packages/geom/src/snap/segmentFeatures.ts
packages/geom/src/snap/stepLine.ts
packages/geom/src/spline/catmullRom.ts
packages/geom/src/spline/interpolation.ts
packages/geom/src/spline/monotone.ts
packages/geom/src/track/arc.ts
packages/geom/src/track/ellipse.ts
packages/geom/src/track/path.ts
packages/geom/src/track/pathData.ts
packages/geom/src/track/place.ts
packages/geom/src/track/run.ts
packages/geom/src/track/shape.ts
packages/geom/src/track/shift.ts
packages/geom/src/track/slice.ts
packages/geom/src/typedArrayJson.ts
packages/geom/src/view.ts
packages/geom/src/viewToMat3.ts

<!-- done: 11 findings, files read: 17 -->
