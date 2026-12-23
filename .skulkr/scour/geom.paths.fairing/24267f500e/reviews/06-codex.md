## An internal contour can add a miter spike outside the original region's grown outline
- where: packages/geom/src/paths/growRegion.ts:74 (growRegion)
- scenario: Grow a positively wound rectangle covering [0,100] × [0,100] by 10 with default joins. Add a same-winding equilateral triangle wholly inside it with its upward tip at (50,1) and a horizontal base. The triangle changes no nonzero fill, but its 60-degree tip grows to (50,-19), beyond the rectangle's grown top at y=-10.
- evidence: read
- severity: medium
- size: function
- cause: contours filled on both sides still generate offsets
- confidence: sure

## Full-length shared edges bypass the pre-growth merge
- where: packages/geom/src/paths/growRegion.ts:101 (crossOrOverlap)
- scenario: Grow two same-winding triangles sharing a full vertical edge from (0,0) to (0,20), with their other vertices at (-20,20) and (20,20). Their union has a 90-degree tip at (0,0). Each half instead receives a 45-degree tip miter, which reaches y=-(1+sqrt(2)) times the growth distance. The union's single 90-degree miter reaches y=-sqrt(2) times that distance. The overlap contributes only t=0 and t=1, so testing exclusively for interior cuts misses the shared edge.
- evidence: read
- severity: medium
- size: function
- cause: fully coincident straight edges have no interior overlap cuts
- confidence: sure

## Two-point fallback pieces can exceed the fitting tolerance by more than an order of magnitude
- where: packages/geom/src/paths/fitRun.ts:92 (fitOne)
- scenario: The existing two-point test supplies (0,0) and (10,0), diagonally upward-facing unit handles at both ends, and tolerance 0.1. The unchecked one-third-chord handles put the midpoint about 1.77 units above the input line. The same fallback handles adjacent sample pairs when a longer simplify or warp run fails to fit. Shorter positive handles can preserve both tangent directions and stay within tolerance.
- evidence: read
- severity: medium
- size: function
- cause: fixed fallback handle lengths bypass the distance check
- confidence: sure

## Close but distinct axis turns can require two Add Extrema invocations
- where: packages/geom/src/paths/extremaAnchors.ts:37 (segmentExtremaTs)
- scenario: For the cubic (0,0), (100,100), (100,100), (0,0.06), the x turn is at t=0.5 and the y turn is near t=0.500075. The first invocation with both axes inserts only the x turn even though its tangent is not horizontal. Splitting reparameterizes the surviving y turn to about t=0.00015 on the second half, so a second invocation adds the missing anchor.
- evidence: read
- severity: low
- size: function
- cause: one parameter threshold conflates distinct x and y turns
- confidence: sure

## Kneading a straight edge moves points outside the brush
- where: packages/geom/src/paths/kneadPath.ts:79 (refine)
- scenario: Dab the horizontal line from (-12,0) to (12,0) with center (0,0), radius 10, delta (0,10), and default detail. The leftmost split under the brush is at x=-9 and moves upward, while x=-12 stays put. The connecting straight segment now lifts points with x between -12 and -10, where the documented falloff is zero.
- evidence: read
- severity: medium
- size: function
- cause: midpoint subdivision leaves segments spanning the brush rim
- confidence: sure

## A retracted cubic handle can hide an offset error larger than the tolerance
- where: packages/geom/src/paths/growOffset.ts:83 (offsetSeg)
- scenario: Grow M0 0 C0 0 0.01 0 0.01 100 L-100 100 L-100 0 Z by 1 with tolerance 0.1. The first cubic's tangent rotates from rightward to nearly vertical within the first 1/64 of its parameter. The resulting first offset piece spans that entire interval when the depth limit is reached. At one fifth of that piece its x is about 0.1, while the point moved by its true normal is at x about 1.
- evidence: read
- severity: medium
- size: function
- cause: unconditional subdivision depth limit accepts an out-of-tolerance fit
- confidence: sure

## A duplicate endpoint makes a curved join lose the path's heading
- where: packages/geom/src/paths/joinAnchors.ts:175 (headingAtLast)
- scenario: Join the last anchor of SVG subpath M0 0 L10 0 L10 0 to the first anchor of M10 10 L20 10 with tension 0.3. The final zero-length line hides the preceding horizontal heading, so the outgoing bridge handle points vertically toward the other endpoint. Removing the redundant line, which leaves the original path's geometry unchanged, gives a horizontal handle. A duplicate initial anchor causes the corresponding failure in headingAtFirst.
- evidence: read
- severity: low
- size: function
- cause: tangent lookup stops at the immediately adjacent degenerate span
- confidence: sure

## A small circular hole can reopen when growth is below the curve tolerance
- where: packages/geom/src/paths/growRegion.ts:287 (collapsed)
- scenario: Inside a positively wound square, place a negatively wound four-cubic circle of radius 0.02 using the usual circle handles, then grow by 0.08 at the default tolerance of 0.1. The hole should already be filled. Each offset endpoint passes through the center to the opposite side, the endpoint handle scales clamp to zero, and the resulting offset pieces still wind negatively around the center. The collapse check is skipped because distance minus tolerance is negative, so the center stays unfilled.
- evidence: read
- severity: medium
- size: function
- cause: the tolerance disables collapse detection on small holes
- confidence: sure

## Placing a near-full-turn spiral can leave its evaluated endpoint at the start
- where: packages/geom/src/paths/eulerSpiral.ts:95 (placeEulerSegment)
- scenario: Fit chord-relative angles -π + 1e-10 and π - 1e-10, then place the fit from (0,0) to (10,0). These are valid angles within the documented half-turn range. The symmetric fit has a positive normalized chord of about 3e-11. Placement substitutes the chord length for the arc length and eulerPointAt(seg,1) lands near (0,0), although seg.p1 is (10,0).
- evidence: read
- severity: low
- size: function
- cause: short normalized chords silently use an incompatible scale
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
<!-- done: 9 findings, files read: 10 -->
