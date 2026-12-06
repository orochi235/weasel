## A straight join can curve using handles from deleted segments
- where: packages/geom/src/paths/joinAnchors.ts:91 (joinSubpathEnds)
- scenario: Delete the curved last segment's endpoint from an open subpath with at least three anchors. The new last anchor retains its old outgoing control. Join it across a gap with default options or zero tension and the retained control shapes the bridge, which should be straight. Closing an open subpath can expose the same unused controls.
- evidence: read
- severity: medium
- size: function
- cause: join reuses controls from the unused sides of open endpoints
- confidence: sure

## Joining an empty subpath throws
- where: packages/geom/src/paths/joinAnchors.ts:79 (joinSubpathEnds)
- scenario: Pass first and last descriptors for two distinct open subpaths in an AnchorSet where one subpath array is empty. The empty array passes validation, any required reversal runs, and coincide reads coordinates of an undefined endpoint. The operation should return false and leave the set untouched.
- evidence: read
- severity: low
- size: line
- cause: subpath existence checked without endpoint existence
- confidence: sure

## Extrema insertion skips a closed one-anchor cubic loop
- where: packages/geom/src/paths/extremaAnchors.ts:45 (addExtremaAnchors)
- scenario: Decode M0 0 C100 100 -100 100 0 0 Z. The closing cubic folds into one anchor with two handles. The loop has interior x and y extremes, but addExtremaAnchors visits zero segments and inserts nothing.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchors.ts, packages/geom/src/paths/anchorEdits.ts
- size: function
- cause: singleton subpaths are assumed to have no drawable closing segment
- confidence: sure

## Fairing can discard a visible adjustment after a large translation
- where: packages/geom/src/paths/fairing.ts:64 (movedFar)
- scenario: Fair an interior anchor at (1000000, 0) with horizontal opposing handles of length 10 and neighboring controls 1 and 4 units above its tangent. The curvature mismatch is fourfold. The solve changes the lengths to about 7.07 and 14.14, but the world-coordinate threshold is about 7.63, so it restores both handles and returns false. Translate the same curve near zero and the edit succeeds. An origin-relative stored path can represent the adjustment.
- evidence: read
- severity: medium
- size: function
- cause: no-op tolerance scales with absolute world coordinates
- confidence: sure

## The cubic fit checker can reject a run that lies exactly on the cubic
- where: packages/geom/src/paths/fitHandles.ts:133 (worstFromPolyline)
- scenario: Check samples (0,0), (90,0), (120,0) against the cubic with those endpoints and controls (40,0), (80,0), with tolerance 1. The flat cubic has eight edges and the first interior sample can only search the first four, ending at x=60. cubicWithin rejects identical geometry. In a refit, uneven sample spacing can therefore force unnecessary splitting.
- evidence: read
- severity: medium
- size: function
- cause: fixed forward search window assumes similar sampling density
- confidence: sure

## A greedy split can lose the tangent at the new join
- where: packages/geom/src/paths/fitRun.ts:54 (fitGreedy)
- scenario: When the fit must split a strongly bending run down to its first sample interval, that interval becomes a line along the first chord. The next fit uses the centered tangent through the sample before and after the split. On a bend those directions differ, so the refit can introduce a corner inside a run meant to be smooth. The same mismatch can occur when fitOne accepts a longer prefix as a line.
- evidence: read
- severity: medium
- size: function
- cause: line fits ignore the tangent shared with the next piece
- confidence: likely

## Oppositely wound disjoint shapes cancel where their growth meets
- where: packages/geom/src/paths/growRegion.ts:71 (growRegion)
- scenario: Grow M0 0 H10 V10 H0 Z M12 0 V10 H22 V0 Z by 2 with default options. Both squares expand outward, but the contours retain opposite winding. Their overlap, including (11,5), has winding zero and drops out of the fill even though it is within 2 units of both original squares.
- evidence: read
- severity: medium
- size: design
- cause: independently offset exterior contours retain incompatible winding signs
- confidence: sure

## A curved hole can reopen after growth passes its center
- where: packages/geom/src/paths/growRegion.ts:272 (offsetSeg)
- scenario: Grow a positive outer contour with a negatively wound, cubic-approximated circular hole of radius 5 by 10. Its inward offset passes the center, so points on the hole move to the opposite side. Clamping handle scales and subdividing still traces an inverted loop with the hole's original winding, cancelling the outer fill at the center. The hole should stay filled once growth reaches its inradius.
- evidence: read
- severity: medium
- size: design
- cause: inward offsets continue through curvature collapse without removing the collapsed hole
- confidence: likely

## The brush cannot grab the body of a closed one-anchor loop
- where: packages/geom/src/paths/kneadPath.ts:77 (refine)
- scenario: Dab with radius 10 at (0,75) on M0 0 C100 100 -100 100 0 0 Z. The curve passes through the brush center, but decoding folds the closing cubic into one anchor at (0,0), segmentEnds rejects that singleton segment, and the anchor lies outside the brush. The dab returns the original path.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts, packages/geom/src/paths/anchorEdits.ts
- size: function
- cause: segment lookup omits drawable singleton closing curves
- confidence: sure

## Extrema insertion adds an anchor where a coordinate stalls without turning
- where: packages/geom/src/paths/extremaAnchors.ts:24 (segmentExtremaTs)
- scenario: Request x extrema for M0 0 C1 1 0 2 1 3. Its x derivative is 3(2t − 1)², positive on both sides of t=0.5, so x never turns. The double root is kept once and addExtremaAnchors splits the curve there anyway.
- evidence: read
- severity: low
- size: function
- cause: stationary roots are accepted without checking for a sign change
- confidence: sure

## Round joins can exceed the requested growth tolerance
- where: packages/geom/src/paths/growRegion.ts:240 (arc)
- scenario: Grow a square by 100 with round joins and tolerance 0.001. Each 90-degree join uses one standard cubic approximation of a circle for any tolerance. At cubic parameter 0.2, its distance from the corner is about 100.027 instead of 100, exceeding the requested tolerance.
- evidence: read
- severity: medium
- size: function
- cause: round arc subdivision ignores tolerance and radius
- confidence: sure

## A shallow curve can enter the brush while its chord misses
- where: packages/geom/src/paths/kneadPath.ts:112 (cubicUnder)
- scenario: Dab on M-10 0 C-10 0.04 10 0.04 10 0 with radius 10 and center (0,10.01). The midpoint at (0,0.03) is inside the brush. The control polygon exceeds the chord by only 0.08, so the flatness test uses the chord alone, misses the intersection, and never adds the midpoint anchor to move.
- evidence: read
- severity: low
- size: function
- cause: chord approximation is used as an exact hit test near the brush rim
- confidence: sure

## Fairing can change a handle's direction while changing its length
- where: packages/geom/src/paths/fairing.ts:97 (fairOne)
- scenario: At (0,0), give a smooth-classified anchor an outgoing handle at (10,0) and an incoming handle at (−10,0.005). The normalized cross product is about 0.0005, inside the smoothness threshold. Put the neighboring controls at (−20,1) and (20,4) to make fairing change the lengths. The incoming control is rebuilt on y=0, rotating the incoming tangent despite the operation's promise to keep each handle's direction.
- evidence: read
- severity: low
- size: function
- cause: both handles are rebuilt from the outgoing unit vector
- confidence: sure

## Files read

packages/geom/src/paths/eulerSpiral.ts
packages/geom/src/paths/extremaAnchors.ts
packages/geom/src/paths/fairing.ts
packages/geom/src/paths/fitHandles.ts
packages/geom/src/paths/fitRun.ts
packages/geom/src/paths/growRegion.ts
packages/geom/src/paths/handleEdits.ts
packages/geom/src/paths/joinAnchors.ts
packages/geom/src/paths/kneadPath.ts

<!-- done: 13 findings, files read: 9 -->
