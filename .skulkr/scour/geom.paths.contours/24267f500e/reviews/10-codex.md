## A shape anchor exactly on a spine break prevents a proper join
- where: packages/geom/src/paths/bendWarp.ts:122 (cutsOf)
- scenario: Bend a 200-unit-wide shape whose horizontal edge has an anchor at x=100 along a spine with two 100-unit legs turning 90 degrees. At a nonzero offset, the first segment is fitted through the outgoing offset point even though the preceding samples approach the incoming offset point. The corner should join the two offset legs at their intersection, just as when the edge has no intermediate anchor.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/bendAlongPath.ts
- size: design
- cause: endpoint breaks excluded from segment-local joins
- confidence: sure

## A near-extremum double crossing of a spine corner can be missed altogether
- where: packages/geom/src/paths/bendWarp.ts:113 (cutsOf)
- scenario: Bend an outline with a cubic edge that turns back in x just beyond a right-angle spine corner, with its x maximum between two uniform samples and both samples short of the corner. The edge crosses twice, but neither crossing is inserted and the samples omit the offset geometry on the second leg. A small excursion in x can switch the normal by 90 degrees and move a wide outline by many units.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: crossing search assumes sampled intervals are monotone
- confidence: sure

## An edge that touches a spine corner and turns back switches sides spuriously
- where: packages/geom/src/paths/bendWarp.ts:131 (cutsOf)
- scenario: With natural fit, use an L-shaped spine with its corner at station 75 and a quadratic outline edge starting at x=0, with control x=150 and ending at x=0. Choose sampling so t=0.5 is a uniform sample. The edge touches station 75 and retreats, but the duplicate break cuts collapse to one and the fit inserts a side switch even though the edge approaches and departs along the same leg.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tangency classified as a single crossing
- confidence: sure

## Expanding corners can move a far-away path's bounds back near zero
- where: packages/geom/src/paths/bounds.ts:81 (drawnBoundsOf)
- scenario: Build a square at (1000000, 1000000) with `setOrigin(0, 0)` and put a round corner on it. Corner expansion rebuilds the path with an automatically chosen origin because the input carries no origin. Bounds reads the rebased coordinates but adds the original path's zero origin, placing the rectangle near zero instead of near the square.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bounds uses the input origin with expanded coordinates
- confidence: sure

## A drawn dot disappears when its path is bent
- where: packages/geom/src/paths/bendAlongPath.ts:48 (bendAlongPath)
- scenario: Bend a motif containing a stroked line and a separate round-capped dot built as `moveTo(50, 10).lineTo(50, 10)` along a straight spine. The contour reader drops the dot, so only the line survives. A dot-only motif returns null. The explicitly drawn zero-length segment should survive as a warped dot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dot contours filtered and zero-length fits suppressed
- confidence: sure

## A corner owned by a repeated closing anchor inherits the opening anchor's attributes
- where: packages/geom/src/paths/cornerSegments.ts:119 (closeContour)
- scenario: Build a square with an explicit line ending on its opening point before close, and set a corner only on that repeated endpoint. Give the opening and repeated anchors different vertex colors. Corner expansion uses the repeated anchor's corner spec, but the source map for the cut uses the opening anchor, so remapping vertex colors assigns the cut the wrong color.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts
- size: function
- cause: corner source tracks implicit aliases only, independently of spec selection
- confidence: sure

## A nested contour can be classified as exposed because a distant probe crosses its container
- where: packages/geom/src/paths/contourSides.ts:96 (filledSideAt)
- scenario: Use a clockwise 100-by-100 outer rectangle and a same-winding inner rectangle from (5, 0.001) to (95, 20). The first probe from the inner top edge is 0.009 units away and crosses the outer top edge. At 0.0009 units both probes are inside the fill, but the first result is returned, classifying the redundant inner contour as exposed to growRegion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a nearer equal pair is treated as confirmation of a farther one-sided result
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

<!-- done: 7 findings, files read: 15 -->
