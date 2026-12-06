## Subdividing a spiral changes its arc length
- where: packages/geom/src/paths/eulerSpiral.ts:238 (subEulerSegment)
- scenario: Fit the circular segment with endpoint angles -2 and 2, then take its first half. The endpoints used to place the half come from the parent's 24-step integration over that interval, while the half's normalized chord comes from 48 steps over the same interval. The chord-to-arc conversion therefore gives a length different from half the original. For varying curvature, the same independent integrations can also rotate adjacent pieces away from their shared tangent.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: re-estimating the transform from independently integrated chords
- confidence: sure

## Axis-extrema insertion splits at a stationary point that never turns
- where: packages/geom/src/paths/extremaAnchors.ts:25 (segmentExtremaTs)
- scenario: On the x axis, cubic control coordinates 0, 1, 0, 1 give a double derivative root at t=0.5. With increasing y, the curve continues rightward through that point, but adding x extrema inserts an anchor there. It should insert only where x reverses direction.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: treating every derivative root as a turn
- confidence: sure

## Fairing rotates the incoming tangent of a nearly collinear smooth anchor
- where: packages/geom/src/paths/fairing.ts:97 (fairOne)
- scenario: Fair just the middle of anchors (-30,10), (0,0), (30,10), where the middle has handles (-10,0.005) and (20,0). The smoothness test accepts it and the length change clears the no-op threshold. The incoming handle is then moved onto y=0, changing its direction even though fairing promises to preserve both handle directions.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: applying the outgoing unit direction to both handles
- confidence: sure

## Fit validation misses nearby edges after a jump in sample spacing
- where: packages/geom/src/paths/fitHandles.ts:133 (worstFromPolyline)
- scenario: Check the straight cubic from (0,0) to (100,0) with controls at its thirds against samples (0,0), (90,0), (100,0) and tolerance 1. The eight-edge validation flattening lies exactly on that run, but the first interior sample only searches the first four edges, finds a distance of 40, and rejects it. Clustered samples can likewise reject a curved fit and trigger extra splits.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fixed forward search window assumes similar sample spacing
- confidence: sure

## A rejected prefix can hide a longer prefix that already fits
- where: packages/geom/src/paths/fitRun.ts:55 (fitGreedy)
- scenario: Fit collinear points with x coordinates 0, 10, 0, 20, 0 at tolerance 0.1. The full run fails and the first midpoint prefix ends back at 0, so bisection discards every longer prefix. The next prefix instead ends at 20 and passes the fitter's own straight-line check for the entire stretch.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: assuming fit acceptance is monotone in prefix length
- confidence: sure

## Refit shortcuts discard the requested endpoint tangents
- where: packages/geom/src/paths/fitRun.ts:72 (fitOne)
- scenario: Refit samples (0,0), (10,0.1), (20,0) with tolerance 0.2 and end tangents taken from the first and last sample edges. The tolerance shortcut emits the horizontal chord, so it loses both nonhorizontal endpoint directions. A two-point piece also bypasses the requested tangents, including at a split where adjacent pieces are meant to share a tangent.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: accepting lines without checking endpoint directions
- confidence: sure

## Oppositely wound shapes cancel where their growth overlaps
- where: packages/geom/src/paths/growRegion.ts:70 (growRegion)
- scenario: Grow disjoint rectangles `M0 0H10V10H0Z M12 0V10H22V0Z` by 2. Both are individually offset outward, but the resulting contours keep opposite windings. Their overlap at (11,5) has winding zero and is unfilled, although the point is within the growth distance of both rectangles.
- evidence: read
- severity: high
- fix: —
- size: design
- cause: retaining opposite winding on exterior offsets that can overlap
- confidence: sure

## Small miter growth clips the requested square corners
- where: packages/geom/src/paths/growRegion.ts:117 (joinPieces)
- scenario: Grow the axis-aligned square from (0,0) to (10,10) by 0.05 using the default miter and tolerance. Each corner gap is about 0.071, so the code snaps the next offset edge to the previous endpoint instead of constructing a miter. The top-left tip (-0.05,-0.05) is absent and the formerly parallel offset edges tilt.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: using curve tolerance to bypass the requested corner join
- confidence: sure

## Round joins can exceed the requested tolerance
- where: packages/geom/src/paths/growRegion.ts:241 (arc)
- scenario: Grow a square by 1000 with a round join and tolerance 0.01. Each 90-degree corner is one standard cubic whose radial error reaches about 0.27 units. The corner approximation ignores the tolerance even though the target offset there is a circle.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: arc subdivision depends only on sweep
- confidence: sure

## Growth leaves an internal turnaround without an outward cap
- where: packages/geom/src/paths/growRegion.ts:293 (offsetSeg)
- scenario: Grow the retraced curve `M0 0 C100 0 100 0 0 0 Z` by 1 with a round join. At the turnaround at (75,0), the split pieces' offset endpoints lie at (75,-1) and (75,1). They are concatenated with no join, and emission starts the second cubic at the first piece's endpoint. The result lacks the round cap that should reach x=76, as it would if the turnaround were an explicit segment boundary.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: subdivision assumes matching normals across a stationary point
- confidence: sure

## Joining an empty subpath throws instead of refusing the endpoint
- where: packages/geom/src/paths/joinAnchors.ts:79 (joinSubpathEnds)
- scenario: Supply an AnchorSet with subpaths [] and [(0,0),(10,0)] and request a join between their first ends. An empty subpath passes the existence check and the function then dereferences its missing anchor. With the empty path ordered second, a first-end join can also reverse the valid subpath before throwing. An empty subpath supplies no end and should yield false without mutation.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: checking subpath presence without checking length
- confidence: sure

## A short nonzero end handle can turn a tangent join by 90 degrees
- where: packages/geom/src/paths/joinAnchors.ts:159 (unit)
- scenario: Join a cubic ending at (10,0) with incoming control (10,-0.0000005) and preceding control (6,0) to a path starting at (20,0), with tension 0.5. Its actual end tangent is vertical, but the heading lookup rejects the short handle and bridges horizontally with a five-unit handle, producing a visible tangent break. The position tolerance for merging endpoints should not erase a defined tangent.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: using the endpoint coincidence threshold for tangent normalization
- confidence: sure

## The knead brush can miss a long shallow curve inside its footprint
- where: packages/geom/src/paths/kneadPath.ts:112 (cubicUnder)
- scenario: Dab a radius-1 brush centered at (500,1.5) on the cubic `M0 0 C333 0.9 667 0.9 1000 0`. Its midpoint is (500,0.675), inside the brush, but its control polygon exceeds its chord length by only about 0.0024. The hit test uses the chord, which misses, so the dab leaves the curve untouched.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: using length excess as a bound on distance to the chord
- confidence: sure

## A grazing knead dab can finish refinement with no anchor under the brush
- where: packages/geom/src/paths/kneadPath.ts:78 (refine)
- scenario: Dab a radius-1 brush with default detail on the line from (0,0) to (100,0), centered at (50.09765625,0.999). The brush hits an interval about 0.089 units wide, centered between the dyadic anchors at 50 and 50.1953125. Refinement stops at that spacing because it is below radius/3, and no anchor receives any displacement, so the edit returns the original path.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: length cutoff independent of the span actually under the brush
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

<!-- done: 14 findings, files read: 9 -->
