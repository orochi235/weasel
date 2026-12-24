## Perpendicular snapping misses a double root between samples
- where: packages/geom/src/snap/segmentFeatures.ts:41 (rootsOn)
- scenario: For the quadratic Bézier with control points (0,0), (5,0), (10,10), drop a perpendicular from (-2.56,9.8). The dot product is proportional to (t-0.4)²(t+0.8), so the perpendicular at t=0.4 has no sign change and falls between the sampled parameters. The function returns no foot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sign-change-only root isolation
- confidence: sure

## Angle snapping can choose a line farther away than another allowed line
- where: packages/geom/src/snap/stepLine.ts:21 (stepLine)
- scenario: With the standard XY basis, a 70° step and a target at 179°, the function returns the 210° line. That line lies 31° from the target, while the allowed 0° line lies only 1° away because a line is undirected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounding a directed angle to choose an undirected line
- confidence: sure

## Unwrapping a short elliptical arc can run millions of integration panels per pointer query
- where: packages/geom/src/track/ellipse.ts:69 (lengthTable)
- scenario: An ellipse with radii 100 and 50 spans 0° to 0.001°. Open nearest for a pointer near the opposite side returns an offset near ±180°, which lengthTo integrates in steps sized from the tiny original sweep. That takes around 46 million Simpson intervals for one query. The pointer position and the original sweep should not determine the cost of integrating a half lap this way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: extrapolation uses the local sweep's integration step
- confidence: sure

## Open path projection ignores a nearer endpoint extension when the finite foot is interior
- where: packages/geom/src/track/path.ts:38 (pathShape.nearest)
- scenario: For M0 0 H100 V20 H-100, query (-80,1) with open:true. The finite foot is (-80,20) while the start ray reaches (-80,0). The open fraction should select the start ray, while distance still measures to the finite track.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ray candidates gated on the finite winning station
- confidence: sure

## Arc drawing can read a different radius from the curve it draws
- where: packages/geom/src/track/arc.ts:60 (arcShape)
- scenario: Create a quarter-circle arc from a mutable spec with radius 100, then change spec.radius to 80 to construct another shape. The first shape's stations and length still use 100, but trackShapeD reads 80 from its retained spec, producing a different curve through those endpoints. An ellipse retains its spec in the same way.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/ellipse.ts
- size: function
- cause: retaining mutable metadata alongside captured geometry
- confidence: sure

## Drawing a path slice can connect separate subpaths
- where: packages/geom/src/track/pathData.ts:73 (polylineD)
- scenario: Slice the path M0 0 H100 M0 50 H100 from 0.25 to 0.75 and pass the resulting TrackShape to trackShapeD. trackSlice returns a wrapper with kind path and no path metadata, so drawing emits a single polyline across the pen lift.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts
- size: design
- cause: path discontinuities are lost through a track wrapper
- confidence: sure

## Track-order placement goes backward on a descending stretch
- where: packages/geom/src/track/place.ts:108 (placeAlongRun)
- scenario: Take a line from (0,0) to (100,0) and trackRun(line, 0.8, 0.2). Reading is still rightward in screen coordinates, so reversed is true and reading starts at x=20. Placing two 10 px items with order track and align start mirrors their centers to x=75 then x=65, although the underlying track goes toward increasing x and the expected centers are x=25 then x=35.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: using the reversal flag without the stretch direction
- confidence: sure

## Nearest can return the fraction of the wrong side of a pen lift
- where: packages/geom/src/track/path.ts:33 (pathShape.nearest)
- scenario: Query (100,50) on M0 0 H100 M100 50 H200. The second stroke's start wins with distance zero at fraction 0.5, but at(0.5) returns (100,0), the end of the first stroke. A full trackRun then recomputes the distance to that other side and reports 50.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/run.ts, packages/geom/src/paths/pathMeasure.ts
- size: design
- cause: both sides of a pen lift share one scalar station
- confidence: sure

## Shifting a multi-subpath track counts the pen lift as travel
- where: packages/geom/src/track/shift.ts:39 (shiftTrack)
- scenario: Shift pathShape of M0 0 H100 M1000 0 H1100 by 10. Both strokes are horizontal so the normal is constant, yet the sampled length sums about 1100 px, including the 900 px lift. The base track and the shifted strokes each contain only 200 px of travel. Placement by shifted distance piles fractions around the jump.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts
- size: design
- cause: sampling across a discontinuity as a chord
- confidence: sure

## A stretch can miss a short subpath altogether when the whole-path nearest lies outside it
- where: packages/geom/src/track/slice.ts:76 (nearestWithin)
- scenario: Use M0 100 H1000 M31 1 V2 M0 200 H1000 M31 0 V-1, restrict to fractions 0 to 0.9, and query (31,0). The last subpath wins the unrestricted query and lies outside the stretch. The one-pixel subpath near fraction 0.5 is the correct answer, but it fits between samples of the fallback and the refinement stays near the much more distant first stroke.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts
- size: design
- cause: uniformly sampling a discontinuous path
- confidence: sure

## The replacer turns ordinary objects into typed arrays after child serialization
- where: packages/geom/src/typedArrayJson.ts:96 (misreadAsWritten)
- scenario: Round-trip {__ta: 'u8', data: {toJSON() { return [42]; }}} with typedArrayReplacer and reviveTypedArrays. When the replacer sees the parent, data is still an object, so it skips wrapping. JSON then calls the child's toJSON and writes a valid tag. The reader turns the entire user object into Uint8Array instead of preserving the JSON object.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collision detection sees fields before their JSON projection
- confidence: sure

## Eager tagging serializes boxed primitives as objects
- where: packages/geom/src/typedArrayJson.ts:145 (tagAt)
- scenario: Serialize a class payload holding new Number(42), new Boolean(false), and new String('hi') through tagTypedArrays. The eager copy emits {}, {}, and {"0":"h","1":"i"}, while JSON.stringify with typedArrayReplacer emits 42, false, and "hi". The eager API promises the same JSON representation for these values.
- evidence: read
- severity: low
- fix:
- size: function
- cause: copying object keys before accounting for JSON primitive unboxing
- confidence: sure

## Uniform Catmull–Rom can draw a loop between consecutive identical anchors
- where: packages/geom/src/spline/catmullRom.ts:44 (segmentSampleAt)
- scenario: Sample (0,0), (10,0), (10,0), (10,10) with uniform mode and two samples per segment. The midpoint of the zero-length anchor interval becomes (10.625,-0.625), introducing an excursion that retraces to the identical anchor. The coincident-anchor fallback used by the other parameterizations should hold the point here too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: testing knot equality even though uniform knots are always one apart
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

<!-- done: 13 findings, files read: 17 -->
