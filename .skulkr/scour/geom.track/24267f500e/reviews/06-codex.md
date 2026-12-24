## Nearby tangent snaps can both disappear
- where: packages/geom/src/snap/segmentFeatures.ts:51 (rootsOn)
- scenario: For the quadratic Bézier with controls (0,0), (50,0), (100,100), query tangents from (51,26.0099). The tangency equation has roots at t=.509 and .511. Both fall between samples .5 and 25/48, with the same sign at the sample endpoints, so the helper returns no tangent snaps despite two valid contacts.
- evidence: read
- severity: medium
- size: function
- cause: fixed sampling detects only isolated sign changes
- confidence: sure

## Open path projection ignores a closer end extension when the bounded foot is interior
- where: packages/geom/src/track/path.ts:38 (pathShape.nearest)
- scenario: On M0 0 L10 0 L10 10 L-10 10, query (-5,4.9) with open enabled. The bounded foot is (-5,10), so the early return leaves f inside the track even though the start extension has the closer foot (-5,0). The distance can still describe the bounded path as documented, while f should describe the extension.
- evidence: read
- severity: medium
- size: function
- cause: endpoint ray search depends on the bounded winner
- confidence: sure

## A path's nearest fraction can select the opposite side of a pen lift
- where: packages/geom/src/track/path.ts:33 (pathShape.nearest)
- scenario: On M0 0 L10 0 M100 0 L110 0, query (100,0). The measure finds the second subpath's start and returns distance zero at f=.5. The same shape's at(.5) selects the first subpath's end (10,0), so a caller placing an item at the result sees a 90 px jump.
- evidence: read
- severity: medium
- size: design
- cause: a single fraction represents both sides of a discontinuity
- confidence: sure

## Opening a shallow elliptical arc makes projection cost grow inversely with its sweep
- where: packages/geom/src/track/ellipse.ts:69 (lengthTable.lengthTo)
- scenario: During an angle edit, build an ellipse with radii 200 and 100 and angles 0 and .001 degrees. An open nearest query on the opposite side integrates about 46 million panels to convert its foot back to a fraction. The same path is used for pointer-driven run scrolling, so dragging can stall even though the geometric search only requires a fixed-size ring.
- evidence: read
- severity: medium
- size: design
- cause: off-arc integration step is tied to the authored sweep
- confidence: sure

## Shifted track projection can choose the wrong subpath
- where: packages/geom/src/track/shift.ts:92 (shiftTrack.nearest)
- scenario: Shift M0 0 L10 0 M11 10 L21 10 by +4 and query (10.5,4). The base path selects the first subpath's end. On the shifted path that point is (10,-4), over 8 px away, while the second subpath starts at (11,6), just over 2 px away. The returned fraction and distance both describe the farther point.
- evidence: read
- severity: medium
- size: function
- cause: projection searches the base track instead of the shifted geometry
- confidence: sure

## SVG drawing can use an edited arc spec against the old stations
- where: packages/geom/src/track/arc.ts:60 (arcShape)
- scenario: Build a 90 degree arc with radius 50, then edit the mutable input spec's radius to 100 before drawing the existing shape. Its station endpoints and length still describe radius 50, but trackShapeD reads radius 100 from the retained spec and draws a different arc through them. Ellipse specs have the same aliasing problem, and editing a shared center can also move an existing track.
- evidence: read
- severity: low
- fix: packages/geom/src/track/arc.ts, packages/geom/src/track/ellipse.ts
- size: function
- cause: construction captures some fields while retaining a mutable spec reference
- confidence: sure

## Track-order placement runs backward on a descending stretch
- where: packages/geom/src/track/place.ts:108 (placeAlongRun)
- scenario: Slice a left-to-right 100 px line with trackRun(shape, .8, .2), then place two 10 px items with start alignment and track order. The run is marked reversed so placement mirrors distances and produces x=75 then x=65. Track order should advance in the underlying line direction from the low end of the stretch, producing x=25 then x=35.
- evidence: read
- severity: medium
- size: line
- cause: reversed describes the argument order rather than the underlying shape direction
- confidence: sure

## The streaming JSON replacer can emit an unescaped typed-array lookalike
- where: packages/geom/src/typedArrayJson.ts:98 (misreadAsWritten)
- scenario: Stringify an ordinary payload {__ta:'u8', data:{toJSON(){return [1,2]}}} with typedArrayReplacer, then parse and call reviveTypedArrays. The parent collision check sees an object in data and skips wrapping, then JSON calls data.toJSON and writes an array. Reviving changes the parent record into Uint8Array instead of preserving the JSON-visible record.
- evidence: read
- severity: medium
- size: function
- cause: tagged-array collision detection runs before child JSON conversion
- confidence: sure

## Slicing a compound path makes its SVG draw across pen lifts
- where: packages/geom/src/track/pathData.ts:73 (polylineD)
- scenario: Slice the path track for M0 0 L10 0 M100 0 L110 0 to [.25,.75] and pass the resulting track to trackShapeD. The slice retains its path kind but loses path metadata, so the generated polyline draws across the gap between the subpaths. Drawing the same [.25,.75] range directly from the original track inserts a pen lift.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts, packages/geom/src/track/pathData.ts
- size: design
- cause: path views lose discontinuity metadata
- confidence: sure

## Wrapping an already converted JSON record can run another toJSON
- where: packages/geom/src/typedArrayJson.ts:172 (typedArrayReplacerWrapping)
- scenario: A class's toJSON returns an instance of another class with one enumerable field __raw = 42 and a prototype toJSON method returning 7. Native JSON writes the returned instance's own keys, giving {"__raw":42}. The replacer moves the already converted instance into a new wrapper property, where JSON calls its toJSON again, causing revival to yield 7 and discard the record.
- evidence: read
- severity: low
- size: function
- cause: wrapper stores the converted object itself under a new serialization key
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

<!-- done: 10 findings, files read: 17 -->
