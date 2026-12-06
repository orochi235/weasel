## Joining a two-anchor run back onto itself keeps two coincident anchors
- where: packages/geom/src/paths/joinAnchors.ts:84 (joinSubpathEnds)
- scenario: Join the first and last anchors of `M0 0 L0 0` → the function reports success and closes the run, but the result still contains two anchors at (0, 0). The join contract says coincident ends merge into a single anchor.
- evidence: read
- severity: low
- fix: none outside the file cited
- size: function
- cause: coincidence merge requires three anchors
- confidence: sure

## Joining an empty subpath throws on the missing endpoint
- where: packages/geom/src/paths/joinAnchors.ts:98 (joinSubpathEnds)
- scenario: Call the public helper on an AnchorSet with one empty open slot and one nonempty open run, naming an end of each → the empty array passes the validity guard, and coincide dereferences an undefined anchor. An empty slot, which anchorsToPath and nearestOpenEnds already handle, has no end and should yield false with no mutation.
- evidence: read
- severity: low
- fix: none outside the file cited
- size: line
- cause: subpath existence check accepts empty arrays
- confidence: sure

## Knead skips shallow curves that pass through the brush
- where: packages/geom/src/paths/kneadPath.ts:112 (cubicUnder)
- scenario: Dab with radius 1 at (500, 1.5) on `M0 0 C333 1 667 1 1000 0` → the curve midpoint (500, 0.75) is inside the brush, but the chord is 1.5 units away. The control polygon exceeds the chord by only about 0.003, so the chord test rejects the whole span and no anchors move or get added.
- evidence: read
- severity: medium
- fix: none outside the file cited
- size: function
- cause: length excess does not bound perpendicular deviation
- confidence: sure

## Retract can delete the only controls of a segment and report no change
- where: packages/geom/src/paths/handleEdits.ts:19 (retractHandles)
- scenario: Select both endpoints of `M0 0 C0 0 10 0 10 0` and retract → both controls are deleted, so the mutable set now serializes the span as L, but false tells the path edit wrapper to discard it. The documented conversion to a straight segment when both ends lose their handles never reaches the returned path.
- evidence: read
- severity: low
- fix: none outside the file cited
- size: function
- cause: change detection checks control displacement only
- confidence: sure

## Add Extrema inserts anchors at stationary points where the coordinate never turns
- where: packages/geom/src/paths/extremaAnchors.ts:24 (segmentExtremaTs)
- scenario: Add x extrema to `M0 0 C1 1 0 2 1 3` → an anchor is inserted at t=0.5. The x derivative is 3(2t−1)², positive on both sides, so there is no interior x extremum. The derivative solver returns the double root and the filter only deduplicates it.
- evidence: read
- severity: low
- fix: none outside the file cited
- size: function
- cause: a stationary root is treated as a turn
- confidence: sure

## Add Extrema and Knead skip one-anchor closed cubic loops
- where: packages/geom/src/paths/extremaAnchors.ts:45 (addExtremaAnchors)
- scenario: Decode `M0 0 C10 0 10 10 0 0 Z` and add extrema → the closing cubic folds into one anchor with both handles, and the loop visits zero segments even though the curve turns in x at t=0.5. Knead also skips this closing segment through segmentEnds, so a radius-2 dab at (7.5, 3.75) cannot deform it.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: segment enumeration equates a singleton contour with zero segments
- confidence: sure

## Fairing rotates the incoming tangent of anchors it accepts as smooth
- where: packages/geom/src/paths/fairing.ts:97 (fairOne)
- scenario: Fair an interior anchor at (0, 0) with incoming control (−1, 0.0005), outgoing control (1, 0), previous outgoing control (−2, 1), and next incoming control (2, 0.25) → the smoothness threshold accepts it, and fairing moves the incoming control onto y=0. The edit promises to change only lengths and preserve each handle's direction.
- evidence: read
- severity: low
- fix: none outside the file cited
- size: function
- cause: outgoing direction reused for incoming curvature and control
- confidence: sure

## Oppositely wound shapes cancel where their grown regions meet
- where: packages/geom/src/paths/growRegion.ts:72 (growRegion)
- scenario: Grow a counterclockwise square spanning x=0–10 and a clockwise square spanning x=12–22, both spanning y=0–10, by 2 with the default miter join. The result leaves (11, 5) unfilled because it lies inside both grown contours with opposite winding. The original squares are disjoint, and their grown regions should fill the overlap.
- evidence: read
- severity: medium
- fix: none outside the file cited
- size: design
- cause: outward normals are corrected but emitted winding is retained
- confidence: sure

## Small miter offsets skew the straight sides of a square
- where: packages/geom/src/paths/growRegion.ts:117 (joinPieces)
- scenario: Grow `M0 0 L10 0 L10 10 L0 10 Z` by 0.05 with default options → the corner gap is about 0.071, so every join snaps before the miter calculation. The first offset edge starts at (−0.05, 0) and ends at (10, −0.05), where the requested miter should carry it from (−0.05, −0.05) to (10.05, −0.05).
- evidence: read
- severity: medium
- fix: none outside the file cited
- size: function
- cause: curve fitting tolerance bypasses straight-edge join construction
- confidence: sure

## The cubic tolerance check rejects good fits to unevenly spaced samples
- where: packages/geom/src/paths/fitHandles.ts:133 (worstFromPolyline)
- scenario: Compare the cubic B(t)=(1000t, 4t²) to the polyline through B(0), B(0.9), B(1), at tolerance 1. At any x the curve and polyline are within 0.81, but the first interior sample at x=900 can only look through the first four flattened edges, ending at x=500. The check rejects a cubic that meets its advertised tolerance, which can force extra pieces when refitting unevenly sampled runs.
- evidence: read
- severity: low
- fix: none outside the file cited
- size: function
- cause: fixed forward search window limits nearest-edge lookup
- confidence: sure

## Joining can expose previously unused endpoint handles
- where: packages/geom/src/paths/joinAnchors.ts:102 (joinSubpathEnds)
- scenario: In a mutable AnchorSet, start with open lines (0, 0) to (10, 0) and (20, 0) to (30, 0). Use moveHandleTo to set the first run's terminal out-handle to (10, 50), which has no segment to shape while the run is open. Join its tail to the second run's head with tension 0 → the handle becomes active and the bridge bows away from the straight gap. The same stale control survives a coincident merge at the tail when the head has no outgoing handle.
- evidence: read
- severity: low
- fix: none outside the file cited
- size: function
- cause: newly connected sides retain controls from previously unused sides
- confidence: sure

## Euler fitting changes feasible near-reversed endpoint tangents
- where: packages/geom/src/paths/eulerSpiral.ts:65 (fitEulerSegment)
- scenario: Fit chord-relative angles −175° and +175° between (0, 0) and (10, 0) → the fitted segment leaves and arrives at −171° and +171°. A constant-curvature segment with k0=350° and k1=k2=k3=0 makes a 350° circular arc with a nonzero chord and satisfies both requested angles.
- evidence: read
- severity: low
- fix: none outside the file cited
- size: function
- cause: unconditional angle clipping excludes valid circular arcs
- confidence: sure

## Growing two exactly canceling contours creates a filled region
- where: packages/geom/src/paths/growRegion.ts:71 (growRegion)
- scenario: Grow `M0 0 H10 V10 H0 Z M0 0 V10 H10 V0 Z` by 1. The source has zero winding everywhere, so neither contour borders any fill. Side detection returns null for both and the fallback offsets one square outward and the other inward, producing a filled band that includes (−0.5, 5).
- evidence: read
- severity: low
- fix: packages/geom/src/paths/contourSides.ts
- size: design
- cause: ambiguous side result conflates absent fill with degenerate contours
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
