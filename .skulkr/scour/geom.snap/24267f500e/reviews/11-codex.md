## Nearest snapping drops a whole segment when its projection lands on the drawing origin
- where: packages/geom/src/snap/pathSnap.ts:267 (findPathSnaps)
- scenario: Draw from (0,0) beside a segment from (0,0) to (100,0), with probe (-1,1), radius 8 and only nearest enabled. The segment's projection is (0,0), which offer discards, so the query returns no hit even though the stroke from just past the start out to about x=7 is in range. The origin exclusion should participate in finding an eligible point on the stroke.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: origin excluded after selecting a single point per segment
- confidence: sure

## A stationary Bézier cusp is offered as both a tangent and a perpendicular from arbitrary origins
- where: packages/geom/src/snap/segmentFeatures.ts:64 (contactRoots)
- scenario: Use the cubic with controls (6,-3), (-2,3), (-2,-3), (6,3). At t=0.5 it has a cusp at (0,0) with horizontal limiting tangent. From (-10,10), the line to that cusp is diagonal, but both contact equations are zero because the first derivative vanishes. A probe near the cusp with either contact kind enabled can snap to a point that does not meet the requested angle.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: zero derivative accepted without a limiting tangent check
- confidence: sure

## A required bounded guide is dropped when the raw move projects past its endpoint
- where: packages/geom/src/snap/resolve.ts:225 (extend)
- scenario: In a 2D point move with identity projection and raw delta (12,4), a custom snap source supplies a required horizontal segment from (0,5) to (10,5). Candidate admission finds the feasible endpoint (10,5). Extension recomputes (12,5) on the infinite line, marks it off-span, and search returns (12,4) with no required member. The required source contract calls for a feasible point in its span, regardless of reach. The ordinary off-end behavior is covered separately by resolve.test.ts.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: required candidate loses its bounded solution during extension
- confidence: sure

## Perspective snapping discards a guide with a visible endpoint in reach when its first trial is clipped
- where: packages/geom/src/snap/screenMetric.ts:96 (settle)
- scenario: Use a camera looking along +y that projects to (100x/y,100z/y) and clips y below 0.1, as the 3D session does with its near plane. At raw world position (0,1,0), offer a ground segment on y=x-2, z=0, from x=1 to x=12, with 125 px reach. The endpoint at (12,10,0) projects 120 px away. The world-nearest point is (1.5,-0.5,0), and the linearization at the raw position minimizes x, picking (1,-1,0). Both are clipped, so settle returns the clipped world point and the resolver rejects the segment despite the reachable visible portion.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: local screen solve stops on the first non-finite trial without a visible seed
- confidence: sure

## Bounded projection can report a feasible result outside its within flat
- where: packages/geom/src/snap/boundedSpan.ts:167 (nearestInSpanOf)
- scenario: Give a bounded face at (0,0) with directions (1,0) and (1,0.0000005), respective ranges [-110,0] and [100,110], and constrain it to the x-axis with the default tolerance. The solver projects the second direction onto the x-axis and sees no miss. Output reconstruction uses the original direction, so every returned point has y at least 0.00005. The face actually misses the axis by more than tolerance and the call should return null.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: feasibility checked with different directions from output reconstruction
- confidence: sure

## Custom angle steps miss a closer allowed line across the atan2 branch cut
- where: packages/geom/src/snap/stepLine.ts:22 (stepLine)
- scenario: Set a move's documented constrain step to 100 degrees in radians and drag at heading -170 degrees. Rounding the principal angle picks -200 degrees, which is 30 degrees away. The allowed +200-degree direction is equivalent to -160 degrees and is only 10 degrees away. The returned line is farther from the drag even when measured as an unoriented line.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: linear rounding of a wrapped angle
- confidence: sure

## A perspective combination fails reach even though its shared line contains an in-reach move
- where: packages/geom/src/snap/resolve.ts:225 (extend)
- scenario: With full 3D input, raw delta zero and projection (100x/z,100y/z), use probes A=(0,0,1) and B=(6,0,2). Give A a target plane at world z=2 and B a target plane at world y=0, each with 65 px reach. Both are live on their own. The combination permits deltas (x,0,1). At x=1.2 each probe moves 60 px, but the sum-of-squares screen solve picks x near 12/13, where B moves about 69 px. Reach checking discards the higher-codimension combination even though it has a feasible move.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/screenMetric.ts
- size: design
- cause: combined displacement optimized without individual reach limits
- confidence: likely

## Files read

packages/geom/src/snap/boundedSpan.ts
packages/geom/src/snap/flat.ts
packages/geom/src/snap/minNorm.ts
packages/geom/src/snap/pathSnap.ts
packages/geom/src/snap/quadrants.ts
packages/geom/src/snap/resolve.bench.ts
packages/geom/src/snap/resolve.ts
packages/geom/src/snap/screenMetric.ts
packages/geom/src/snap/segmentFeatures.ts
packages/geom/src/snap/stepLine.ts

<!-- done: 7 findings, files read: 10 -->
