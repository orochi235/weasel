## A cubic that only touches a spine break jumps to the other side
- where: packages/geom/src/paths/bendWarp.ts:119 (cutsOf)
- scenario: In natural fit, bend the cubic from (0, 10) through (40, 10), (40, 10) to (0, 10), with the baseline at y=0 and a right-angle spine turn at station 30. With tolerance 0.5, sampling hits the maximum at t=0.5. Stations before and after it both stay on the arriving leg. The interval ending at the maximum registers a break, the interval leaving it excludes the same station, and bentPieces emits a point offset along the second leg's normal even though the shape never passes onto that leg.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: interval endpoint contact treated as a crossing
- confidence: sure

## A shape anchor on a spine break bypasses the corner join
- where: packages/geom/src/paths/bendWarp.ts:121 (cutsOf)
- scenario: In natural fit, bend an outline with a horizontal edge at nonzero baseline offset along a right-angle polyline spine, and split the outline edge with an anchor at the station of the turn. The same edge with no extra anchor gets a corner join. With the anchor, both segment-local cuts exclude the endpoint and the fit draws the normal jump as part of one leg instead of joining both offset legs.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/bendAlongPath.ts
- size: design
- cause: segment-local joining drops endpoint breaks
- confidence: sure

## Bending an outline drops its stroked dots
- where: packages/geom/src/paths/bendAlongPath.ts:48 (bendAlongPath)
- scenario: Bend a path containing a line and a separate dot drawn with moveTo(10, 5).close() along a straight horizontal spine. The line survives but the dot is removed by contour decoding. A dot-only path returns null even though the dot draws, as recognized by drawnBoundsOf. The bend should carry the drawn point to its bent position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dot preservation omitted during decoding and fitting
- confidence: sure

## Nearby disjoint fill can reverse the reported outside of a thin contour
- where: packages/geom/src/paths/contourSides.ts:95 (filledSideAt)
- scenario: Probe the midpoint of the top edge of a rectangle extending from y=0 to y=0.0005, alongside a separate filled rectangle covering the same x range and y=-0.2 through -0.005. With a starting probe distance of 0.1, the first two pairs see only the separate rectangle and return that side as filled. Probes at 0.0001 would see the actual inside of the edge. The outsideSide caller starts at 0.1 for a 1000-unit edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: early return before near probes
- confidence: sure

## Bending a smooth one-anchor loop makes its seam kink
- where: packages/geom/src/paths/bendSegment.ts:46 (bendSegment)
- scenario: Bend a closed one-anchor loop at t=0.5 with its outgoing and incoming handles initially horizontal, opposite and nonzero, and drag vertically. Both controls move vertically in the same direction. The smoothness repair explicitly skips the shared anchor, leaving noncollinear seam tangents even though the documented smooth anchor behavior promises to keep its handles aligned.
- evidence: read
- severity: low
- fix:
- size: design
- cause: shared anchor skipped by smoothness repair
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
