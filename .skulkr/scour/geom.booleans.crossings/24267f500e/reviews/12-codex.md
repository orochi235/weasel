## Knife loses a chord at an ordinary-scale stationary cubic crossing
- where: packages/geom/src/booleans/cutCrossings.ts:138 (recordCrossing)
- scenario: Cut the filled contour `M0 -27 C1 63 2 -147 3 343 L0 343 Z` horizontally from (-0.0625,0) to (0.9375,0). The cut enters at x = 0 and exits at x = 0.9, where the cubic's y polynomial is (10t − 3)³. The root finder returns t = 0.3. The first derivative's first two differences interpolate to a small negative value and zero, respectively, since 0.7 × 90 rounds below 63. The side calculation therefore treats the exit as a second entry. The knife finds no entry–exit pair and returns null.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exact zero comparison discards the isolated root's crossing direction
- confidence: sure

## Triangle union closes a real gap after translating the mesh
- where: packages/geom/src/booleans/meshJunctions.ts:124 (junctionRings)
- scenario: Union two float32 triangles with points (1000000,0), (1000010,0), (1000000,-10) and (1000002,0.0625), (1000008,0.0625), (1000005,10). The gap of 0.0625 is stored exactly. The horizontal edge of the first triangle accepts both endpoints of the second triangle's horizontal edge because the large x coordinate sets a perpendicular tolerance of 0.09375. The inserted edge then cancels the second triangle's edge and covers the gap. Translating the same mesh back near zero leaves the gap open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: perpendicular junction tolerance uses the magnitude of the coordinate along the edge
- confidence: sure

## Multi-path scissors cuts a concurrent crossing twice and produces a tiny extra piece
- where: packages/geom/src/booleans/snipAtCrossings.ts:41 (snipPathsAtCrossingsTracked)
- scenario: Snip the horizontal segment (0,0)→(10,0) against (0,-1)→(10,2) and (0,-2)→(10,4). Both cutters meet the target at x = 10/3. After the first cut the right-hand piece starts at the float32 value 3.33333325386. The second cut reparses that piece and hits farther along by about 1.19e-8 of its length, exceeding the 1e-9 endpoint exclusion. There are three pieces of the horizontal path instead of two.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/splitBySegment.ts, packages/geom/src/booleans/snipTracked.ts
- size: design
- cause: intermediate float32 serialization before all cut stations are collected
- confidence: sure

## An interior loop is dropped if the same knife gesture makes a long slit
- where: packages/geom/src/booleans/splitBySegment.ts:84 (splitPathByPolyline)
- scenario: Use a 0–100 square with perimeter vertices every 10 units and a square hole from (45,45) to (55,55). Cut through (-5,50), (20,50), (20,35), (30,35), (30,45), (20,45), (20,50), (50,50). The cut makes an interior loop at x=20–30, y=35–45 and a slit from the outer boundary to the hole. During the second orientation pass the longest segment is the 25-unit stretch of the slit, with fill on both sides. The entire contour is discarded for loop ownership, so the loop yields no piece and only the slit is returned.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: treating the two sides of a traced slit as a fill-boundary orientation probe
- confidence: sure

## A knife chord tangent to a hole can transfer it to the wrong piece
- where: packages/geom/src/booleans/cutRegions.ts:13 (assembleRegions)
- scenario: Cut the square (0,0)–(100,100) with a hole drawn as `M60 60 L60 40 L40 40 L40 60 Z`, using a vertical knife from (60,-5) to (60,105). The knife runs along the right edge of the hole and leaves it on the left piece. The hole probe is (60,50), exactly on the chord. The strict +x ray test assigns it to the right piece, whose area lies to the right of x=60. The left piece loses its hole, and the detached negative loop in the right piece can itself fill under the nonzero rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hole ownership inferred from one point that can lie on a shared cut edge
- confidence: sure

## An interior knife loop that grazes a hole can fill the hole
- where: packages/geom/src/booleans/cutPolyline.ts:205 (cutOutLoops)
- scenario: In the square (0,0)–(100,100) with hole `M60 60 L60 40 L40 40 L40 60 Z`, make a closed rectangular cut (60,45)→(80,45)→(80,55)→(60,55)→(60,45). The loop lies in the filled region and shares a short stretch with the hole. The hole's first edge midpoint (60,50) is classified inside the cut by the ray test on the cut's left edge. The whole hole is moved into the extracted piece even though its interior lies outside the cut, and the remainder fills the original hole.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: containment uses a single boundary midpoint with an ambiguous on-edge result
- confidence: sure

## A loop that returns to its entry point duplicates the original knife region
- where: packages/geom/src/booleans/splitBySegment.ts:113 (knife)
- scenario: Cut a square (0,0)–(10,10) along (-2,5)→(0,5)→(5,3)→(5,7)→(0,5)→(-1,5). The cut enters and exits at the same point on the same boundary edge and encloses an interior triangle. Loop removal leaves an empty chord spine, but the knife still pairs the two crossings. Each arc between them wraps all the way around the square because the stations are identical. Both copies are returned, and extracting the triangle from one still leaves the other copy covering it.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/cutLoops.ts
- size: function
- cause: a closed loop with an empty spine is also registered as a chord between coincident stations
- confidence: sure

## Files read

packages/geom/src/booleans/curvePieces.ts
packages/geom/src/booleans/curveShapes.fixtures.ts
packages/geom/src/booleans/curveTrace.ts
packages/geom/src/booleans/cutCrossings.ts
packages/geom/src/booleans/cutLoops.ts
packages/geom/src/booleans/cutPolyline.ts
packages/geom/src/booleans/cutRegions.ts
packages/geom/src/booleans/edgeCrossings.ts
packages/geom/src/booleans/faceArrangement.bench.ts
packages/geom/src/booleans/faceCycles.ts
packages/geom/src/booleans/glyphCell.fixture.ts
packages/geom/src/booleans/index.ts
packages/geom/src/booleans/meshJunctions.ts
packages/geom/src/booleans/meshOutline.ts
packages/geom/src/booleans/ops.ts
packages/geom/src/booleans/ringFill.ts
packages/geom/src/booleans/ringsToPath.ts
packages/geom/src/booleans/snipAtCrossings.ts
packages/geom/src/booleans/snipTracked.ts
packages/geom/src/booleans/splitBySegment.ts
packages/geom/src/booleans/trianglesToPath.ts
packages/geom/src/booleans/vertexFans.ts

<!-- done: 7 findings, files read: 22 -->
