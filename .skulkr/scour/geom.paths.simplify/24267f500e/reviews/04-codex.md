## Joining paths can connect an implicit start to the preceding part
- where: packages/geom/src/paths/pathOrigin.ts:109 (joinPaths)
- scenario: Join an open part `M10 0 L20 0` with a polygon containing only `L0 10`. The latter starts at the implicit origin by itself, but the joined commands draw from (20,0) to (0,10) instead of starting a separate stroke at (0,0). If the first part closes, the second still inherits the preceding pen rather than starting at its own origin.
- evidence: read
- severity: medium
- size: function
- cause: raw command concatenation loses implicit starts
- confidence: sure

## Direction marks omit a nonzero segment that doubles back to its start
- where: packages/geom/src/paths/pathStructure.ts:123 (midMark)
- scenario: For `M0 0 C10 0 10 0 0 0`, both the midpoint derivative and the chord are zero, so no mark is emitted despite the stroke traveling out to (7.5,0) and back. Use a one-sided heading at the stationary midpoint so the nonzero segment still has a direction mark.
- evidence: read
- severity: low
- size: function
- cause: chord fallback also vanishes at a stationary midpoint
- confidence: sure

## SVG export and anchor decoding disagree on the first point of a path with an origin
- where: packages/geom/src/paths/pathToD.ts:26 (pathToD)
- scenario: A polygon with origin (5,7) and commands `L`, `Z` at local (10,0) exports `M5 7L15 7Z`, as the export test expects. The same polygon passed to `pathToAnchors` or to the contour reader used by Roughen and Pucker/Bloat starts and closes at (0,0). Those readers add the origin to stored coordinates before passing them to a walker whose initial pen is hard-coded to zero. With an origin near x=1000000 the effects deform a million-unit stroke where SVG draws a ten-unit one.
- evidence: read
- severity: medium
- fix: packages/geom/src/commands.ts, packages/geom/src/paths/anchors.ts, packages/geom/src/paths/cubicContours.ts
- size: design
- cause: readers disagree on the initial pen in world space
- confidence: sure

## Reach ignores nearby boundaries as the path moves away from the coordinate origin
- where: packages/geom/src/paths/reachPath.ts:101 (reachToMeet)
- scenario: Extend a horizontal path from (1000000,0) toward a vertical boundary at x=1000000.5. That half-unit hit is rejected by a one-unit touching threshold. Translate both paths back near zero and the same hit succeeds. Locally rebased paths can store the half-unit separation exactly.
- evidence: read
- severity: medium
- size: function
- cause: contact threshold scales with absolute world position
- confidence: sure

## Spacing mode can allocate 10,001 anchors on a single open line
- where: packages/geom/src/paths/resamplePath.ts:106 (allocate)
- scenario: Resample an open line of length 10,000 with spacing 1. The spacing branch accepts 10,000 pieces, then the output also includes the first anchor, exceeding the documented 10,000-anchor limit. Each open contour contributes an extra anchor beyond the piece count, and lone points also contribute anchors.
- evidence: read
- severity: low
- size: function
- cause: cap counts pieces instead of output anchors
- confidence: sure

## Default resample count bypasses the allocation cap
- where: packages/geom/src/paths/resamplePath.ts:114 (allocate)
- scenario: Resample a straight open polyline of 12,001 anchors with `keepCorners: false` and omit count. The input anchor count becomes the allocation target without the clamp applied to an explicit count. The output has 12,001 anchors even though only two are fixed and the requested allocation can be capped at 10,000.
- evidence: read
- severity: low
- size: line
- cause: fallback count skips clamping
- confidence: sure

## Infinite repeat spacing produces an invalid array length
- where: packages/geom/src/paths/repeatAlongPath.ts:78 (layout)
- scenario: Repeat a finite shape on an ordinary open line with `spacing: Infinity` to prevent a second copy. The fit formula divides Infinity by Infinity, then `stationsAlongPath` attempts `new Array(NaN)` and throws even if the caller caps the run at one.
- evidence: read
- severity: low
- size: function
- cause: nonfinite spacing enters finite-fit arithmetic
- confidence: sure

## Reach can rebuild a curved extension whose endpoint misses the hit
- where: packages/geom/src/paths/reachPath.ts:113 (reachToMeet)
- scenario: With a curved end, use unbounded curvature mode and put a vertical wall where the first quarter-turn cubic crosses it near the start of the turn. The search finds a point on the quarter-turn cubic. It converts that point to a distance using the fraction of the cubic's arc length, then rebuilds a shorter circular-arc approximation from scratch. A circular cubic's interior differs from the ideal circle, so the rebuilt endpoint can land to one side of the wall.
- evidence: read
- severity: medium
- size: function
- cause: hit curve and output curve are fitted over different intervals
- confidence: sure

## Reversing a closed single-cubic loop reports no change
- where: packages/geom/src/paths/pathStructure.ts:43 (reverseSubpaths), packages/geom/src/paths/segmentType.ts:39 (segmentsBetweenAnchors)
- scenario: Decode `M0 0 C0 20 20 20 0 0 Z`. The decoder folds the closing curve into a single anchor with both handles. Reversing should swap those handles but skips the subpath, and direction marks skip the same real segment. Selecting the anchor lists segment (0,0), but the straightness query returns null and conversion has no effect because `segmentEnds` rejects it.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: singleton subpath assumed to have no segment
- confidence: sure

## Roughening at detail zero erases a closed single-segment loop
- where: packages/geom/src/paths/roughenPath.ts:49 (roughenPath)
- scenario: Roughen `M0 0 C0 20 20 20 0 0 Z` with `size: 1, detail: 0`. The cubic contour contains one segment, and sampling it produces just its first anchor. The polyline helper returns no segments for that point and the writer skips it, so the entire contour disappears instead of retaining even its one offset anchor.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/contourSamples.ts, packages/geom/src/paths/cubicContours.ts
- size: function
- cause: one-point sampled contours discarded during rebuild
- confidence: sure

## Distinct roughen seeds can choose identical offsets everywhere
- where: packages/geom/src/paths/roughenPath.ts:24 (seedWord)
- scenario: Use seed 0.5 and then use the signed integer seed `Math.imul(0x3fe00000, 0x27d4eb2f)`. Both use exactly the same seed word for every point, contrary to the documented distinct offsets for every distinct seed.
- evidence: read
- severity: low
- size: function
- cause: double seeds folded into the same 32-bit space as integer seeds
- confidence: sure

## Resampling can turn a smooth anchor into a visible join
- where: packages/geom/src/paths/resamplePath.ts:161 (fitPiece)
- scenario: Resample `M0 0 Q2.5 .5 5 .5 Q7.5 .5 10 0` with count 3 and the default tolerance. The middle anchor is already smooth and at half the arc length. Both halves are within tolerance of their chords, so the shortcut emits two lines. Those chords have different headings and the middle anchor loses its tangent.
- evidence: read
- severity: medium
- size: function
- cause: chord shortcut bypasses tangent continuity
- confidence: sure

## Partial simplification moves a closed seam even when the original start survives
- where: packages/geom/src/paths/simplifyAnchors.ts:54 (simplifyAnchorsAt)
- scenario: Simplify selected indices 3, 4, 0, 1 of the closed polygon through (0,0), (10,0), (10,10), (0,10), (0,5). The run loses the collinear (0,5) and keeps its right-angle corner at the original start (0,0). The seam nevertheless moves to (10,0) because the index update maps every old head inside the splice to its last anchor.
- evidence: read
- severity: medium
- size: function
- cause: splice tracks the end of the refit instead of the surviving start
- confidence: sure

## Simplifying with a shallow decorated corner can remove the visible corner treatment
- where: packages/geom/src/paths/simplifyPath.ts:114 (breaksOf)
- scenario: Give the middle point of `M0 0 L100 0 L200 20` a round corner radius of 40, then simplify with tolerance 0.1. Its roughly 11-degree turn misses the default corner cutoff, and the similarly sized neighboring segments do not create a long-straight break. The fit samples the two undecorated lines and never transfers the interior corner spec, so it removes the round treatment and measures its tolerance against the sharp construction geometry.
- evidence: read
- severity: medium
- size: function
- cause: active corner specs neither fix anchors nor contribute to fit samples
- confidence: sure

## Reversed parameter bounds measure lines and curves differently
- where: packages/geom/src/paths/segmentLength.ts:131 (segmentLength)
- scenario: For the same straight ten-unit stroke, ask for the length from parameter 0.75 to 0.25. A line returns -5. The degree-elevated quadratic with midpoint control returns 0 because each backward panel is rejected. Reversing the parameter bounds should give a consistent result for both encodings.
- evidence: read
- severity: low
- size: line
- cause: the line fast path and curve panels disagree on backwards intervals
- confidence: sure

## Fitting tangents to an empty sample array returns undefined control points
- where: packages/geom/src/paths/schneiderFit.ts:146 (fitWithTangents)
- scenario: Pass an empty filtered sample list to the exported `fitCubicWithTangents` using default options. Chord length is zero and the fallback spreads two undefined endpoints into empty objects. The declared Point results have undefined x and y, so using them in geometry introduces NaN.
- evidence: read
- severity: low
- size: function
- cause: missing empty-input handling before accessing endpoints
- confidence: sure

## Poise offers a drag grip that cannot move on a symmetric S-curve
- where: packages/geom/src/paths/poiseHandles.ts:44 (poiseLines), packages/geom/src/paths/poiseHandles.ts:114 (poiseFactorToward)
- scenario: For `M0 0 C20 30 80 -30 100 0`, both handles are off their anchors and a grip appears. Their offsets sum to zero, so the grip is fixed at (50,0) for every scale. Every drag destination yields a factor of 1 and never changes the curve, though the editor presents this grip as a handle that scales it.
- evidence: read
- severity: medium
- size: function
- cause: grip eligibility ignores coincident positions for all scales
- confidence: sure

## Repeating an oversized shape can return open-path stations in reverse order
- where: packages/geom/src/paths/repeatAlongPath.ts:74 (layout)
- scenario: Request three 20-unit-wide copies along a ten-unit open path with spacing omitted. The gap becomes -25, so the stations are returned at distances 10, 5, and 0. Each copy overlaps the path and survives clipping, but the result walks backward from the last station to the first, contrary to the station order and first/last placement contract.
- evidence: read
- severity: low
- size: function
- cause: automatic negative gap can exceed the item width
- confidence: sure

## Large finite line coordinates overflow the segment length
- where: packages/geom/src/paths/segmentLength.ts:35 (speed), packages/geom/src/paths/segmentLength.ts:205 (segmentTAtLength)
- scenario: Measure the line `[0, 0, 1e155, 0]` in two dimensions. Its length is representable, but the speed squares the delta and returns Infinity. An arc-length request of 5e154 then returns parameter 0 instead of 0.5. Tiny coordinates can likewise square to zero and turn a finite stroke into a zero-length one.
- evidence: read
- severity: low
- size: function
- cause: unscaled sum of squares overflows or underflows
- confidence: sure

## Choosing an origin can turn finite points into infinite stored coordinates
- where: packages/geom/src/paths/pathOrigin.ts:90 (originFor)
- scenario: Build a path through world coordinates whose x is 1e308 and whose y values are 0 and 1. The bounds are finite, but adding the two x bounds before halving overflows. The resulting infinite origin makes the stored x offsets negative infinity, and reading the points yields NaN.
- evidence: read
- severity: low
- size: line
- cause: bounds midpoint adds before halving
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

<!-- done: 20 findings, files read: 15 -->
