## A two-sample refit can exceed the requested tolerance
- where: packages/geom/src/paths/fitRun.ts:92 (fitOne)
- scenario: Fit samples (0,0) and (90,0) with start and backward end tangents both (0,1), and tolerance 0.5. The cubic has both controls 30 units above the chord and reaches y=22.5, yet the two-sample branch accepts it without checking. Short fallback pieces should still respect the tolerance, for example by shortening the handles while retaining their directions.
- evidence: read
- severity: medium
- size: function
- cause: unchecked chord-third fallback
- confidence: sure

## A redundant interior contour can push a miter outside the grown region
- where: packages/geom/src/paths/growRegion.ts:74 (growRegion)
- scenario: Grow a square spanning (0,0) to (100,100) by 10 with default options. Add a same-winding triangle (50,1), (60,31), (40,31) inside it. This leaves the input nonzero fill identical, so the grown fill should still start at y=-10. Both sides of the triangle are filled, but its null side falls through to growth with the square's winding. The triangle's apex miter has ratio sqrt(10), below the default limit of 4, and adds a spike reaching y≈-30.62.
- evidence: read
- severity: medium
- size: function
- cause: growth includes contours with fill on both sides
- confidence: sure

## The Euler fitter can return a tangent nearly opposite the requested one
- where: packages/geom/src/paths/eulerSpiral.ts:64 (fitEulerSegment)
- scenario: Fit a horizontal chord with start angle -π and end angle +π, both valid chord-relative representations of a backward-pointing tangent. The raw angle subtraction sets k0 to 2π, with a starting chord integral near zero and an unstable chord angle. After 12 Newton steps the start-angle residual is about -3.09 radians, and the function returns that fit. Equivalent representations of the backward direction should still produce the requested endpoint tangents.
- evidence: read
- severity: low
- size: function
- cause: angle branch ambiguity and unchecked Newton residual
- confidence: sure

## Files read

packages/geom/src/paths/eulerSpiral.ts
packages/geom/src/paths/extremaAnchors.ts
packages/geom/src/paths/fairing.ts
packages/geom/src/paths/fitHandles.ts
packages/geom/src/paths/fitRun.ts
packages/geom/src/paths/growOffset.ts
packages/geom/src/paths/growRegion.ts
packages/geom/src/paths/handleEdits.ts
packages/geom/src/paths/joinAnchors.ts
packages/geom/src/paths/kneadPath.ts

<!-- done: 3 findings, files read: 10 -->
