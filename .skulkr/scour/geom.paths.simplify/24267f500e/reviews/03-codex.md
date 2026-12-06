## Reach skips nearby boundaries as the path moves away from the origin
- where: packages/geom/src/paths/reachPath.ts:101 (reachToMeet)
- scenario: Extend a horizontal end at (1000000, 0) toward a vertical boundary at x=1000000.5. The exactly representable intersection is 0.5 units away, but the touching threshold is 1 and the boundary is ignored.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: world-position-scaled contact threshold
- confidence: sure

## Spacing allocation can exceed the anchor limit before fitting
- where: packages/geom/src/paths/resamplePath.ts:106 (allocate)
- scenario: An open line 10000 units long with spacing 1 gets 10000 pieces and 10001 anchors. Each open subpath contributes an initial anchor in addition to its pieces, and standalone moves contribute anchors without pieces.
- evidence: read
- severity: low
- fix:
- size: function
- cause: counts pieces as anchors
- confidence: sure

## The default resample count bypasses the documented allocation limit
- where: packages/geom/src/paths/resamplePath.ts:112 (allocate)
- scenario: Resample a straight open polyline with 12000 anchors and keepCorners false. With count omitted, allocation asks for all 12000 anchors, while an explicit count of 12000 is capped to 10000. No fitting subdivisions are needed in either case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cap applied only to finite explicit counts
- confidence: sure

## Joining a part with an implicit start connects it to the previous part
- where: packages/geom/src/paths/pathOrigin.ts:109 (joinPaths)
- scenario: Join an open M10 10 L20 10 path and a standalone command stream L0 5 L5 5. The second part should start at its own implied pen at (0, 0). The joined stream instead runs directly from (20, 10) to (0, 5), changing both the stroke and the fill contour.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: concatenates command streams without materializing implicit starts
- confidence: sure

## SVG export and anchor decoding disagree on the start of a rebased implicit subpath
- where: packages/geom/src/paths/pathToD.ts:27 (pathToD)
- scenario: Export a polygon with only L10 0 and origin (5, 7). SVG starts the segment at (5, 7), consistent with path bounds, but pathToAnchors starts it at world (0, 0) because it walks already translated coordinates from a zero pen. An anchor-based edit followed by export therefore changes the segment without an edit to either endpoint.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: initial pen is unrebased in anchor decoding
- confidence: sure

## Direction marks omit nonzero segments with a stationary midpoint and coincident ends
- where: packages/geom/src/paths/pathStructure.ts:123 (midMark)
- scenario: M0 0 C10 0 10 0 0 0 travels out and back. Its midpoint derivative and endpoint chord both vanish, so it gets no mark even though it has 15 units of length and a well-defined incoming heading at the midpoint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: both tangent fallbacks vanish on retraced curves
- confidence: sure

## Equalizing handles can extend a handle far past the curve's corner
- where: packages/geom/src/paths/poiseHandles.ts:145 (equalizeSegmentHandles)
- scenario: Use anchors (0, 0) and (10, 100) with tips (100, 0) and (10, 99). The handle lines meet at (10, 0), behind the first tip. The documented fallback gives both handles length 50.5. The code averages their corner fractions and grows the second handle to 500.5.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tests whether the intersection is ahead of anchors instead of tips
- confidence: sure

## Repeat station layout can throw for positive spacing on an ordinary path
- where: packages/geom/src/paths/repeatAlongPath.ts:59 (stationsAlongPath)
- scenario: Ask for stations with spacing 1e-8 on a 100-unit horizontal line, leaving count and size unset. The inferred count exceeds the JavaScript array length limit and new Array throws RangeError. The same failure occurs with an explicit count above the limit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded station count passed directly to array allocation
- confidence: sure

## Even repeat placement can advance backward on an open path
- where: packages/geom/src/paths/repeatAlongPath.ts:74 (layout)
- scenario: Repeat a 20-unit-wide shape twice on a 10-unit line with default spacing. The two stations are at distances 10 and 0 in that order. The requested first-start and last-end alignment is impossible at this width, and the spacing formula silently reverses the run instead of retaining its documented order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gap can be more negative than the item width
- confidence: sure

## Resampling can flatten a spike that falls between its 16 checks
- where: packages/geom/src/paths/resamplePath.ts:161 (fitPiece)
- scenario: Resample M0 0 L50 0 L50 20 L50 0 L1600 0 with count 2, keepCorners false, and tolerance 0.5. The spike lies between arc distances 50 and 90, before the first interior check at 102.5. All checked points lie on the endpoint chord, so resampling returns a straight line 20 units away from the spike tip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed arc-length samples can skip entire original segments
- confidence: sure

## Distinct practical seed values can give identical roughening
- where: packages/geom/src/paths/roughenPath.ts:26 (seedWord)
- scenario: Seeds 1.5 and 1720188928 generate identical offsets for every point. The former has float64 words 0x3ff80000 and 0, whose mix produces the latter, and the int32 fast path returns that value directly.
- evidence: read
- severity: low
- fix:
- size: design
- cause: seed space collapsed to one int32 before hashing
- confidence: sure

## Arc length handles reversed parameter intervals differently for lines and curves
- where: packages/geom/src/paths/segmentLength.ts:131 (segmentLength)
- scenario: Compare a unit horizontal line and the quadratic with controls (0, 0), (0.5, 0), (1, 0). Both trace the same path at the same speed. Measuring from t=0.75 to t=0.25 returns -0.5 for the line and zero for the quadratic. Both should follow the same interval convention.
- evidence: read
- severity: low
- fix:
- size: line
- cause: line fast path bypasses panel interval handling
- confidence: sure

## Large finite segments overflow the length calculation while their lengths are representable
- where: packages/geom/src/paths/segmentLength.ts:34 (speed)
- scenario: Measure the line from (0, 0) to (1e160, 0). The true length is the finite number 1e160, but squaring the derivative overflows to Infinity, and segmentTAtLength consequently reports 0 at half the length.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unscaled sum of squared components in speed and hull measurement
- confidence: sure

## Selecting the only anchor in a closed point offers a nonexistent segment
- where: packages/geom/src/paths/segmentType.ts:37 (segmentsBetweenAnchors)
- scenario: Select anchor 0 of M10 10 Z. The function reports segment (0, 0), but isSegmentStraight returns null for that segment and convertSegments cannot act on it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closed segment count includes single-anchor subpaths
- confidence: sure

## Simplifying a selected run can replace the last anchor's corner
- where: packages/geom/src/paths/simplifyPath.ts:97 (simplifySpan)
- scenario: Select a run ending in two coincident anchors where only the last has an outgoing handle. If the preceding coincident anchor has an explicit corner, skipping the zero-length final fit leaves that preceding anchor's corner on the surviving end, and the last anchor's outgoing handle is added to it. The selected end's corner metadata should survive the splice with its outside handle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: skipped zero-length final fit also skips the end corner
- confidence: sure

## Simplification removes explicit corners on shallow bends
- where: packages/geom/src/paths/simplifyPath.ts:114 (breaksOf)
- scenario: Simplify M0 0 L10 0 L20 1 with an explicit nonzero corner spec on the middle anchor and tolerance 1. The turn is below 40 degrees and the samples fit the chord, so the middle anchor and its authored corner are dropped even though the refit copies corner specs on retained anchors.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed-anchor detection ignores authored corner specs
- confidence: likely

## Tangent fitting can run indefinitely with an infinite refinement count
- where: packages/geom/src/paths/schneiderFit.ts:149 (fitWithTangents)
- scenario: Pass three distinct points to public fitCubicWithTangents with passes Infinity, such as from an unbounded quality setting. The refinement loop cannot reach its upper bound and blocks the caller. The count needs a finite bound or an explicit rejection.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unvalidated public iteration limit
- confidence: sure

## Pucker and roughen delete standalone anchors
- where: packages/geom/src/paths/puckerBloatPath.ts:33 (puckerBloatPath)
- scenario: Apply a nonzero pucker amount or roughen size to a path consisting of M10 20, or to a compound path containing that point alongside another contour. The conversion only carries subpaths with segments, so the standalone anchor disappears entirely instead of remaining an editable point after the effect.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/roughenPath.ts, packages/geom/src/paths/cubicContours.ts
- size: function
- cause: effects round-trip through a segment-only contour model
- confidence: sure

## Files read

packages/geom/src/paths/pathOrigin.ts
packages/geom/src/paths/pathStructure.ts
packages/geom/src/paths/pathToD.ts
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

<!-- done: 18 findings, files read: 15 -->
