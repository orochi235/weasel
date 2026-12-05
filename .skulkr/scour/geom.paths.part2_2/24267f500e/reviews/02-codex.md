## Joining a part that starts with a drawing command adds a connecting stroke
- where: packages/geom/src/paths/pathOrigin.ts:108 (joinPaths)
- scenario: Join an open part drawn as `M20 0 L30 0` with a zero-origin polygon whose only command is `L10 0`. The second polygon starts at (0, 0) on its own, but the combined stream draws its line from (30, 0), extending the previous contour.
- evidence: read
- severity: medium
- size: function
- cause: Concatenation assumes every part supplies its own moveto
- confidence: sure

## A cubic that turns back onto its starting point can lose its direction mark
- where: packages/geom/src/paths/pathStructure.ts:123 (midMark)
- scenario: Use an open cubic with both endpoints at (0, 0) and both controls at (10, 0). It travels to (7.5, 0) and back, but both the derivative and chord are zero, so no mark is emitted despite the segment having length.
- evidence: read
- severity: low
- size: function
- cause: The chord is the only fallback for a stationary midpoint
- confidence: sure

## Poise equalization uses crossings that are behind the handle tips
- where: packages/geom/src/paths/poiseHandles.ts:142 (equalizeSegmentHandles)
- scenario: For anchors (0, 0) and (1, -3) with handle tips (2, 0) and (1, -1), the rays meet at (1, 0), behind the first tip. The documented fallback would keep both lengths at 2. Instead the function averages the fractions of 1 and 3 and changes the lengths to 4/3 and 4.
- evidence: read
- severity: low
- size: line
- cause: Intersection is tested against anchor positions alone
- confidence: sure

## Reach skips nearby strokes as the path moves farther from zero
- where: packages/geom/src/paths/reachPath.ts:101 (reachToMeet)
- scenario: End a horizontal path at x=1,000,000 with an origin near that point. Put vertical boundaries half a unit and two units ahead. Both distances are representable in local coordinates, but the first is discarded by the one-unit touching threshold and the extension runs to the farther stroke.
- evidence: read
- severity: medium
- size: function
- cause: A contact tolerance based on absolute position ignores rebased storage
- confidence: sure

## Repetition with a very small spacing throws before placing any stations
- where: packages/geom/src/paths/repeatAlongPath.ts:59 (stationsAlongPath)
- scenario: Request stations on a 100-unit line with the default station size and spacing `1e-8`, leaving count unset. The fit is about ten billion and `new Array(n)` throws RangeError. Infinite spacing also propagates NaN as the array length on an open path.
- evidence: read
- severity: medium
- size: function
- cause: The computed item count is used as an array length without bounding or validating it
- confidence: sure

## Resampling can exceed its allocation cap before fitting any curves
- where: packages/geom/src/paths/resamplePath.ts:106 (allocate)
- scenario: Resample an open 100-unit straight line with spacing 0.01. The spacing branch accepts 10,000 pieces and emits 10,001 anchors because it omits the initial anchor. The default-count branch likewise leaves the source anchor count uncapped.
- evidence: read
- severity: low
- size: function
- cause: Spacing compares piece count to an anchor limit and the default branch bypasses the clamp
- confidence: sure

## Roughening can assign identical offsets to a fractional seed and an integer seed
- where: packages/geom/src/paths/roughenPath.ts:27 (seedWord)
- scenario: Roughen the same path with seed 1.5 and seed `Math.imul(0x3ff80000, 0x27d4eb2f)`. The double for 1.5 has upper word 0x3ff80000 and lower word zero, so both seeds select exactly the same offsets despite the per-seed promise.
- evidence: read
- severity: low
- size: design
- cause: All seed values are reduced to a single 32-bit word
- confidence: sure

## Reversing a closed subpath skips a cubic that returns to its only anchor
- where: packages/geom/src/paths/pathStructure.ts:43 (reverseSubpaths)
- scenario: Decode `M0 0 C20 0 0 20 0 0 Z`. The closing cubic folds into one anchor with two handles. Reverse returns false and leaves the loop's winding unchanged. Swapping those handles would reverse the loop while retaining its start.
- evidence: read
- severity: medium
- size: line
- cause: Anchor count is used as a proxy for segment count
- confidence: sure

## Segment selection reports a segment for a closed moveto with no edge
- where: packages/geom/src/paths/segmentType.ts:37 (segmentsBetweenAnchors)
- scenario: Decode `M5 5 Z` and select its only anchor. The selection returns segment (0, 0), but isSegmentStraight returns null and convertSegments skips it. The list should only contain usable segment references.
- evidence: read
- severity: low
- size: line
- cause: The selection loop counts a singleton close unconditionally
- confidence: sure

## Reaching along a curvature arc can stop off the boundary it found
- where: packages/geom/src/paths/reachPath.ts:113 (reachToMeet)
- scenario: Use `M-300 15 C-200 15 -100 0 0 0` in curvature mode. Its ending curvature gives a radius of 1,000. Put a vertical boundary at the x coordinate of the first quarter-arc cubic at t=0.25. The search intersects that cubic, which bulges beyond the circle there. The returned extension is rebuilt to the measured distance and its endpoint lies on the circle, so it cannot equal the computed hit even before coordinate rounding.
- evidence: read
- severity: medium
- size: function
- cause: The intersection is discarded and reconstructed from nominal arc length
- confidence: sure

## Resampling can turn a smooth join into a handleless anchor
- where: packages/geom/src/paths/resamplePath.ts:161 (fitPiece)
- scenario: Resample `M0 0 C3 0.5 7 0.5 10 0 C13 -0.5 17 -0.5 20 0` with count 3 and the default tolerance. The equal-length curves meet smoothly at (10, 0) with a downward-sloping tangent, but both fit the horizontal chord within tolerance. The middle anchor loses both handles and its original heading.
- evidence: read
- severity: medium
- size: function
- cause: The straight-line shortcut bypasses end-tangent constraints
- confidence: sure

## Pucker and roughen erase visible zero-length strokes
- where: packages/geom/src/paths/puckerBloatPath.ts:33 (puckerBloatPath)
- scenario: Apply pucker or roughen with a nonzero setting to `M5 5 L5 5` drawn with round caps. It originally renders as a dot. The shared cubic-contour conversion drops the zero-length line, then each effect reconstructs an empty path, removing the dot.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/roughenPath.ts, packages/geom/src/paths/cubicContours.ts
- size: design
- cause: Contour conversion discards drawable zero-length subpaths
- confidence: sure

## The tangent fitter collapses a three-sample out-and-back run
- where: packages/geom/src/paths/schneiderFit.ts:203 (solveLS)
- scenario: Fit samples (0, 0), (10, 0), (0, 0), with both endpoint tangents pointing in +x under the API's backward end-tangent convention. The one interior sample makes the normal matrix singular, so both handle lengths fall back to zero. Equal positive handle lengths of 40/3 instead produce a cubic through all three samples.
- evidence: read
- severity: medium
- size: function
- cause: A rank-deficient fit falls back to a zero endpoint chord
- confidence: sure

## Reversed parameter intervals give incompatible lengths for the same straight geometry
- where: packages/geom/src/paths/segmentLength.ts:131 (segmentLength)
- scenario: Measure the interval from 0.75 to 0.25 on a 12-unit line. Line controls (0, 0), (12, 0) give -6, but cubic controls (0, 0), (4, 0), (8, 0), (12, 0) yield zero because every panel is skipped. Both describe the same geometry and traversal and should follow one interval convention.
- evidence: read
- severity: low
- size: line
- cause: Only the curve integrator rejects descending intervals
- confidence: sure

## Simplifying selected anchors can erase a capped dot
- where: packages/geom/src/paths/simplifyAnchors.ts:52 (simplifyAnchorsAt)
- scenario: Select all three anchors of `M5 5 L5 5 L5 5` in an open round-capped stroke. The refit deduplicates all its samples, returns one anchor, and is spliced in because it is shorter. Encoding the result writes a bare moveto, which no longer renders the original dot.
- evidence: read
- severity: medium
- size: function
- cause: The splice accepts a one-anchor refit for a drawable open subpath
- confidence: sure

## SVG export turns a leading close with no subpath into a visible dot
- where: packages/geom/src/paths/pathToD.ts:26 (pathToD)
- scenario: Export `new PathBuilder().close().moveTo(20, 20).lineTo(30, 20).build()` with a round-capped stroke. The original leading close has no current contour. The exported `M0 0ZM20 20L30 20` creates a zero-length closed contour that renders a dot at (0, 0) alongside the line. A close with no current subpath should add no geometry.
- evidence: read
- severity: medium
- size: function
- cause: A synthetic moveto is inserted before a close even when nothing is open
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

<!-- done: 16 findings, files read: 15 -->
