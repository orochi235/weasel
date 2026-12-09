## Corner decoding starts implicit contours at the wrong point on paths with an origin
- where: packages/geom/src/paths/cornerSegments.ts:65 (decodeContours)
- scenario: A polygon with origin (20000, 0) and stored commands L10 0 L10 10 starts at (20000, 0). The decoder walks world coordinates but initializes the pen at (0, 0), so corner expansion and restoration see a 20010-unit first edge instead of a 10-unit edge.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing origin argument to the world-space walker
- confidence: sure

## A closed dot is missing from drawn bounds
- where: packages/geom/src/paths/bounds.ts:41 (drawnBoundsOf)
- scenario: M50 60 Z is retained as a drawn dot by pathToCubicContours with keepDots and can show under round stroking. Bounds ignores both commands, reports no drawn point, and boundsOfPaths skips the dot instead of including (50, 60).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: close treated as drawing nothing even when it closes a move into a dot
- confidence: sure

## A shape edge ending at a sharp spine corner is fitted across the normal jump
- where: packages/geom/src/paths/bendAlongPath.ts:87 (appendBent)
- scenario: Bend M0 0 L10 0 L10 2 L20 2 in natural mode along M0 0 L10 0 L10 10. At station 10 the offset positions from the two legs differ. Each edge is fitted separately, and bentPieces omits breaks at edge endpoints. The edge on the side opposite the selected endpoint frame is fitted across the jump, and the join never goes through the corner-joining logic used when the same station falls inside an edge.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/bendWarp.ts
- size: design
- cause: spine joins processed only within each source segment
- confidence: sure

## Rebasing a builder shifts corner specs onto the preceding anchors
- where: packages/geom/src/paths/builder.ts:181 (rebased, called by setOrigin and build)
- scenario: Seed a builder with a polygon whose stream is L10 0 L10 10 L0 10 Z and whose corner array rounds flat index 0 at (10, 0). Calling setOrigin(10, 0) inserts an explicit M at the old implicit start. The copied corner array still names index 0, which now rounds (0, 0), while (10, 0) becomes index 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic move adds a numbered anchor without remapping corner metadata
- confidence: sure

## Carrying corners can replace the effective start spec with a dormant twin's spec
- where: packages/geom/src/paths/cornerCarry.ts:63 (carryCorners)
- scenario: Reverse a closed contour that opens with a cubic and has an explicit straight closing line to its first point. Give the opening M a round corner and the closing line's coincident endpoint a bevel. Before reversal corner expansion prefers the opening spec. After reversal the final segment is a cubic back to the start, so both source specs map to the same flat index. The later bevel assignment wins and changes the drawn corner.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/winding.ts
- size: function
- cause: target anchor collisions overwrite the earlier placement
- confidence: sure

## A distant probe can mistake a redundant inner contour for a fill boundary
- where: packages/geom/src/paths/contourSides.ts:71 (filledSideAt)
- scenario: Under nonzero fill, put a clockwise 1000-by-10 rectangle at (10, 0.05) inside a clockwise 2000-by-100 rectangle at (0, 0). The first probes at the inner top edge are 0.1 units away, so one lands outside the outer rectangle and the other lands in the fill. outsideSide returns 1 even though both immediate sides of the inner edge are filled and its documented result is null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first disagreement wins even when a probe crosses an unrelated boundary
- confidence: sure

## Natural-fit bending wraps around a short closed spine despite promising straight extension
- where: packages/geom/src/paths/bendAlongPath.ts:51 (bendAlongPath)
- scenario: Bend a 50-unit line with natural fit along the perimeter of a 10-by-10 rectangle. Its final 10 units wrap back onto the first edge, so the end is (10, 0). The option promises to continue straight past the spine end, which would take the point to (0, -10) along the last edge's heading.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/bendWarp.ts
- size: function
- cause: closed-spine wrapping overrides the documented natural overflow behavior
- confidence: sure

## A square corner cannot be restored after collinear cut endpoints are removed
- where: packages/geom/src/paths/cornerRestore.ts:117 (findRun)
- scenario: Give the middle anchor of M0 20 L0 0 L20 0 a square corner with setback 5. Its trace is (0, 5) through (0, 0) to (5, 0). Feed the geometrically identical three-anchor path back through keepCorners after a rewrite collapses collinear points. Both trace endpoints lie on the two edges incident to the middle anchor, but findRun requires two different anchors for the cut run. The intact editable corner is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: run detection requires at least one whole segment within the cut
- confidence: sure

## Short nonzero lines lose their tangent while equivalent cubics retain it
- where: packages/geom/src/paths/cornerSegments.ts:145 (unit)
- scenario: Sample a line from (0, 0) to (1e-13, 0) with sampleContour. The coordinates and arc length are nonzero, but its direction is null. An equivalent cubic with its controls at thirds produces (+1, 0), since the cubic travel test scales its epsilon to the curve. This matters when effects sample normalized artwork before a later scale-up.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absolute zero-length threshold applied to straight tangents
- confidence: sure

## An arriving heading can point backward at a rounded-off arc-length boundary
- where: packages/geom/src/paths/arcRun.ts:108 (arcRun)
- scenario: Measure a straight 100-unit segment ending at (0, 0), followed by a monotone cubic to (0.1, 0) with its last control at its endpoint. Ask for the arriving heading at the run's length. The local distance recovered from 100.1 minus 100 falls slightly below the cubic's length. paramAt therefore returns just under 1. cubicTravelAt treats the first derivative as zero and uses the sign of the second derivative for the outgoing side, returning (-1, 0) instead of (+1, 0).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint station converted back by subtraction instead of snapping to the endpoint parameter
- confidence: sure

## A backtracking cut is folded into a single traversal
- where: packages/geom/src/paths/cornerRestore.ts:113 (liesOnTrace, called by findRun)
- scenario: Restore a bevel with anchor (0, 0) and cut from (0, 10) to (10, 0) into M0 20 L0 10 L6 4 L4 6 L10 0 L20 0. Every sample lies on the bevel so the run passes, and the folded cut has the expected endpoints. The output drops 4√2 units of travel, changing the length and dash placement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: membership checks ignore ordering along the trace
- confidence: sure

## Files read

packages/geom/src/paths/arcRun.ts
packages/geom/src/paths/bendAlongPath.ts
packages/geom/src/paths/bendSegment.ts
packages/geom/src/paths/bounds.ts
packages/geom/src/paths/boundsOfPaths.ts
packages/geom/src/paths/builder.ts
packages/geom/src/paths/compose.ts
packages/geom/src/paths/contourSamples.ts
packages/geom/src/paths/contourSides.ts
packages/geom/src/paths/cornerCarry.ts
packages/geom/src/paths/cornerOffset.ts
packages/geom/src/paths/cornerRestore.ts
packages/geom/src/paths/cornerSegments.ts

<!-- done: 11 findings, files read: 13 -->
