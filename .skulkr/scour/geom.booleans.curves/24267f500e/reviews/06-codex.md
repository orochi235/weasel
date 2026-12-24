## Face arrangement drops a closed cubic when its flattening uses one chord
- where: packages/geom/src/booleans/curveFaces.ts:74 (flatten)
- scenario: Pass the filled SVG path `M0 0 C0 10 10 10 0 0 Z` to pathFaceArrangement with flattenTolerance 20. The chord formula selects one chord, both ends are (0,0), and arrangeLines drops it. The API returns no face although the cubic encloses a connected filled region. A coarse tolerance should still leave enough chords to represent the closed contour.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chord count considers deviation only, allowing a closed loop to collapse
- confidence: sure

## The knife drops a thin ring when its side probes cross the opposite boundary
- where: packages/geom/src/booleans/contours.ts:182 (orientBoundaries)
- scenario: In splitBySegment, use a compound path with a 100000-by-100000 rectangle and a disjoint 10-by-0.05 rectangular strip, and cut across the strip. The probe distance is at least 0.14 for both contours. On the strip's longest side both probes land outside its fill, so the strip is omitted from the knife's boundary list and the cut through it is missed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one probe distance derived from the bounds of unrelated contours
- confidence: sure

## Curve-preserving union omits an entire small closed cubic
- where: packages/geom/src/booleans/curveEdges.ts:196 (cutEdges)
- scenario: Union a 100000-by-100000 rectangle with a disjoint SVG loop `M 100010 0 C 100010 2 100012 2 100010 0 Z`. The cubic has a single shared start/end vertex and a control box diagonal of about 2.83. The arrangement only keeps such loops above 100 times its snap distance, about 14.1 here. No edge remains for the loop, so classification succeeds on the rectangle alone and the union silently loses the loop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closed-loop eligibility depends on the bounding box of all operands
- confidence: sure

## Nearby parallel edges are merged across an empty gap
- where: packages/geom/src/booleans/curveOverlap.ts:42 (sharedStretch)
- scenario: Union the rectangles [0,10] × [0,10] and [10.005,20.005] × [0,10] with a disjoint curved operand near x=100000. The combined extent makes snap about 0.1 and the classification probe about 0.01. The facing sides pass the overlap samples and are merged. At the merged side, each probe lands inside one rectangle, so classification accepts the merge and union deletes both facing boundaries. The output fills the gap and joins two originally separate components.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/curveBoolean.ts, packages/geom/src/booleans/curveEdges.ts, packages/geom/src/booleans/curveClassify.ts
- size: design
- cause: shared-edge detection and side probes both span the real gap
- confidence: likely

## A distant operand can make a complete straight-edged face count as a sliver
- where: packages/geom/src/booleans/curveFaces.ts:260 (contourFaces)
- scenario: In pathFaceArrangement, combine a 0.05-by-0.05 rectangle near the origin with a second rectangle near x=100000. The small rectangle's edges survive arrangement snapping, but its 0.0025 area is below the roughly 0.01 cutoff derived from the full extent. The result omits the small rectangle and all its neighbors even though it is a complete disconnected component with no intersections or curved approximation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global sliver threshold applied to independent components
- confidence: sure

## Files read

packages/geom/src/booleans/adapter.ts
packages/geom/src/booleans/arrangement.ts
packages/geom/src/booleans/clipper.ts
packages/geom/src/booleans/contourSegments.ts
packages/geom/src/booleans/contours.ts
packages/geom/src/booleans/coverageBoundary.ts
packages/geom/src/booleans/crossingPolish.ts
packages/geom/src/booleans/curveBoolean.ts
packages/geom/src/booleans/curveClassify.ts
packages/geom/src/booleans/curveEdges.ts
packages/geom/src/booleans/curveFaces.ts
packages/geom/src/booleans/curveOverlap.ts

<!-- done: 5 findings, files read: 12 -->
