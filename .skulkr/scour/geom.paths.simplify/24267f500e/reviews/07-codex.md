## Rebasing a join can shift corner specs onto later anchors
- where: packages/geom/src/paths/pathOrigin.ts:181 (joinedCorners)
- scenario: Join a part based at x=100000 with another nearby part whose cubic closes 0.001 units short of its start, using a common origin at x=0 through joinPathsFrom. Float32 re-encoding can round the second part's cubic endpoint onto its start. The joined stream folds that endpoint away, but joinedCorners still counts it from the source stream. A following part's corner spec lands one anchor late.
- evidence: read
- severity: low
- fix:
- size: function
- cause: corner offsets computed before re-encoding and folding
- confidence: sure

## The welder's documentation promises matches against inputs that its grid skips
- where: packages/geom/src/paths/pointWelder.ts:5 (welder)
- scenario: With snap 1, ask for (0,0), (0.75,0), then (1.5,0). The second input is within snap of the third and is its first qualifying previous input. The third returns itself, as intended by the representative-only behavior tested in pointWelder.test.ts. A caller following the documented first-previous-point rule gets a different weld.
- evidence: read
- severity: low
- fix:
- size: line
- cause: contract omits representative-only search
- confidence: sure

## Reach skips distinct nearby boundaries on wide paths
- where: packages/geom/src/paths/reachPath.ts:137 (crossingPieces)
- scenario: An open line ends at x=100000 relative to its origin. A separate vertical stroke 0.05 units ahead is representable at that scale, but its intersection is dropped because the touch cutoff is 0.1 units and is applied to every boundary. The first stroke ahead should stop the extension.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: origin-relative touch heuristic rejects distinct crossings
- confidence: sure

## Resampling can exceed the advertised spacing cap before fitting begins
- where: packages/geom/src/paths/resamplePath.ts:160 (allocate)
- scenario: Resample a 10,001-anchor zigzag polyline with spacing 0.1 and the default keepCorners. Every zigzag anchor is fixed. Allocation falls back to 10,000, then returns with all spans still allocated one piece each, emitting at least 10,001 anchors regardless of fitting tolerance. The spacing cap and corner preservation need a defined precedence.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fixed anchors can exhaust the budget
- confidence: sure

## The cubic fitter can move a control away from its constrained optimum
- where: packages/geom/src/paths/schneiderFit.ts:237 (heldAboveFloor)
- scenario: Fit samples (0,0), (2,0), (3,0) at parameters 0, 0.5, 1 with zero refinement passes, start tangent (0,0) and end tangent (-1,0). The start control stays pinned, and the end control would fit best at its minimum handle length. Because neither unconstrained length exceeds the floor, both fall back to a third of the chord. This puts the midpoint at x=1.125, farther from the sample than the constrained fit near x=1.5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chord-third fallback overrides bounded least-squares minimum
- confidence: sure

## Simplification discards a corner spec at an interior coincident stop
- where: packages/geom/src/paths/simplifyPath.ts:141 (fitStops)
- scenario: Simplify an open run through (0,0), (10,0), (10,0), (10,10), where only the second copy of (10,0) has a corner spec. Both copies become stops, but the stretch between them dedupes to one point and is skipped. The first fitted segment writes the first copy's metadata, and the next fit reuses that anchor without applying the second copy's spec. The spec should travel with the surviving anchor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: skipped interior stops never transfer corner metadata
- confidence: sure

## Files read

packages/geom/src/paths/pathOrigin.ts
packages/geom/src/paths/pathStructure.ts
packages/geom/src/paths/pathToD.ts
packages/geom/src/paths/pointWelder.ts
packages/geom/src/paths/poiseHandles.ts
packages/geom/src/paths/puckerBloatPath.ts
packages/geom/src/paths/reachPath.ts
packages/geom/src/paths/repeatAlongPath.ts
packages/geom/src/paths/resamplePath.ts
packages/geom/src/paths/roughenPath.ts
packages/geom/src/paths/samePolygon.ts
packages/geom/src/paths/schneiderFit.ts
packages/geom/src/paths/segmentLength.ts
packages/geom/src/paths/segmentType.ts
packages/geom/src/paths/simplifyAnchors.ts
packages/geom/src/paths/simplifyPath.ts

<!-- done: 6 findings, files read: 16 -->
