## A single looping cubic is never cut at its self-crossing
- where: packages/geom/src/paths/mergeRegion.ts:57 (mergeRegion)
- scenario: Merge `M0 0 C6 6 -3 6 3 0 Z`. The cubic revisits the same point at two distinct interior parameters, but the crossing search only compares different segments. The closing line meets the cubic only at its ends. The cubic therefore survives as one crossing piece or is dropped whole, so the result cannot outline both filled lobes as noncrossing contours.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/crossingsAmong.ts
- size: design
- cause: no within-segment intersection search
- confidence: sure

## Small positive tolerances can make endpoint welding hang
- where: packages/geom/src/paths/mergeRegion.ts:222 (welder)
- scenario: Merge a rectangle at (100, 100) with width and height 10 and `tolerance: 1e-12`. Its first endpoint maps to grid indices around 1e17, where subtracting or adding 1 leaves the number unchanged. The inner neighbor loop then repeats the same empty-cell lookup forever. The positive finite tolerance passes the API's validation and should return a result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: floating-point cell index used as a loop counter
- confidence: sure

## A malformed repeated arc ending on a group boundary lets later commands draw
- where: packages/geom/src/paths/pathData.ts:83 (readArcArgs)
- scenario: Parse `M0 0 A5 5 0 0 1 10 0 ! L20 0`. The arc reader returns exactly seven arguments when it encounters the junk where a repeated arc could begin. The lowerer accepts the group and also draws the following line. The valid arc should survive, but the path should stop at the syntax error.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathFromD.ts
- size: function
- cause: lexical failure discarded when returning the valid prefix
- confidence: sure

## Unrecognized punctuation inside ordinary arguments is silently removed
- where: packages/geom/src/paths/pathData.ts:61 (readNumbers)
- scenario: Parse `M0 0 L10% 20 L30 40`. The global number scan skips the percent sign and produces both lines with no warning. The first lineto has no complete coordinate pair before the invalid character, so the path should stop there.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathFromD.ts
- size: function
- cause: unanchored numeric scan
- confidence: sure

## A large arc with a short chord collapses to a straight line
- where: packages/geom/src/paths/pathFromD.ts:269 (arcToCubics)
- scenario: Parse `M0 0 A1000000000 1000000000 0 1 1 10 0`. The normalized endpoint vectors have x components of magnitude 5e-9 and equal y components of magnitude 1 after rounding. The normalized dot product rounds to 1, so acos returns zero. Sweep selection leaves zero unchanged and the emitted cubic has both controls at its endpoints. The large-arc flag calls for an almost complete circle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: small signed angle lost before sweep selection
- confidence: sure

## A singular pose is reapplied to geometry already stored in world space
- where: packages/geom/src/paths/pathInWorld.ts:90 (worldEditToStorage)
- scenario: Pass a pose with `transform: [1, 0, 0, 0]` and a world edit that draws a diagonal from (0, 0) to (10, 10). The inverse is null, so the edit is stored as drawn, but the returned pose still carries the singular transform. Applying `pathInWorld` then collapses the diagonal to y=5, violating the round-trip contract.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retained singular transform on world-space fallback
- confidence: sure

## World-space paths deform rounded corners differently from painting
- where: packages/geom/src/paths/pathInWorld.ts:66 (pathInWorld)
- scenario: Project an unchanged 100×100 rounded polygon with corner radius 10 through a pose with `transform: [2, 0, 0, 1]`. The renderer's pose-frame helper resolves corners before transforming them into 20×10 elliptical rounds. This helper transforms the authored polygon and scales its radius by the square root of 2, so consumers resolving the result see circular rounds of radius about 14.14 instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bypassed corner-aware pose frame
- confidence: sure

## Nearest returns a point off the nearest station even for a query on the curve
- where: packages/geom/src/paths/pathMeasure.ts:153 (measurePath)
- scenario: Measure `M0 0 Q0 20 10 0` with `flattenTolerance: 100` and query (2.5, 10), the curve point at parameter 0.5. The projection onto its sole chord chooses 25% of the chord, which the code then treats as 25% of the actual curve length. The returned point is earlier on the curve with a positive distance, even though a zero-distance station exists.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: chord projection used as final arc-length estimate
- confidence: sure

## A coincident straight cubic and line leave a duplicate boundary
- where: packages/geom/src/paths/mergeRegion.ts:138 (once)
- scenario: Merge `M0 0 L10 0 L10 10 L0 10 Z M0 0 C2 0 8 0 10 0 L10 10 L0 10 Z`. The coincident top edges survive deduplication because their controls differ and only one is tagged straight. Both classify as region boundaries. Chaining consumes one top edge in the square and closes the spare edge into a zero-area contour that strokes over the same boundary.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: coincidence keyed by representation rather than geometry
- confidence: sure

## A nonzero curve can measure as a zero-length path
- where: packages/geom/src/paths/pathMeasure.ts:112 (measurePath)
- scenario: Measure the open curve `M0 0 C0.2 0 0 0.2 0 0` at the default tolerance of 0.5. Flattening generates one zero-length chord and the chord loop skips it. The exact table still contains the nonzero cubic, but the empty-chord fallback returns length 0 and every station at the origin. `pointAlongPath` also returns the origin at the halfway fraction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-length fallback depends on flattening rather than the length table
- confidence: sure

## Nearest and at disagree across a pen lift
- where: packages/geom/src/paths/pathMeasure.ts:162 (measurePath)
- scenario: Measure `M0 0 L10 0 M100 0 L110 0`. The nearest result for (10, 0) has distance zero, point (10, 0), and s=10. Calling `at(10)` selects the outgoing run and returns (100, 0), while the underlying length table selects the earlier run and returns (10, 0). A consumer round-tripping the station or matching a stroke trim jumps across the gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: different tie rules at a discontinuity in the length parameter
- confidence: sure

## Tiny finite radii can make a valid SVG arc vanish
- where: packages/geom/src/paths/pathFromD.ts:246 (arcToCubics)
- scenario: Parse `M0 0 A1e-310 1e-310 0 0 1 20 0`. Normalizing the half-chord by the radius overflows, leaving NaN after the attempted radii correction. The cubic loop never runs, even though the radii can be scaled up to 10 and the requested semicircle fits in ordinary coordinates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflow in radius correction before normalization
- confidence: sure

## Files read

packages/geom/src/paths/markers.ts
packages/geom/src/paths/mergeRegion.ts
packages/geom/src/paths/nearestAnchor.ts
packages/geom/src/paths/pathAt.ts
packages/geom/src/paths/pathAwayFromAnchors.ts
packages/geom/src/paths/pathData.ts
packages/geom/src/paths/pathDistance.ts
packages/geom/src/paths/pathEndExtension.ts
packages/geom/src/paths/pathFromD.ts
packages/geom/src/paths/pathInWorld.ts
packages/geom/src/paths/pathMeasure.ts

<!-- done: 12 findings, files read: 11 -->
