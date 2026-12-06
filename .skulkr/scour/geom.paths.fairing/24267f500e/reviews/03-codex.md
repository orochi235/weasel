## Joining with a straight bridge can activate handles that were previously unused
- where: packages/geom/src/paths/joinAnchors.ts:102 (joinSubpathEnds)
- scenario: Give the last anchor of one open run an outgoing handle above the path, then join it to the first anchor of another run across a horizontal gap with tension 0 or omitted. The previously unused handle becomes a control of the new segment when serialized, curving the bridge. The same happens with the unused handles of a run joined to itself. Both modes promise a straight bridge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unused endpoint handles retained on the newly connected sides
- confidence: sure

## Merging coincident ends can bend an existing straight segment
- where: packages/geom/src/paths/joinAnchors.ts:99 (joinSubpathEnds)
- scenario: Join an open run whose tail has an unused outgoing handle to a coincident head that leaves along a line. The head has no outgoing handle, so the stale tail handle becomes a control of the existing line. When closing a run by merging coincident ends, an unused first incoming handle similarly survives if the last incoming handle is absent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: conditional copying treats an absent handle as a request to retain the old one
- confidence: sure

## Joining an empty open subpath throws
- where: packages/geom/src/paths/joinAnchors.ts:79 (joinSubpathEnds)
- scenario: Pass an AnchorSet containing an empty open subpath and a nonempty open subpath to the exported joinSubpathEnds. The empty array passes the truthiness check. The function gets an undefined end and dereferences it in coincide, potentially after reversing the other array. It should return false without mutation because the empty subpath has no end.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the guard checks subpath existence without checking for anchors
- confidence: sure

## The fit distance check can reject an exact irregularly sampled cubic
- where: packages/geom/src/paths/fitHandles.ts:132 (worstFromPolyline)
- scenario: Check the cubic from (0,0) to (100,0) with controls (0,0) and (100,0), against the collinear run [(0,0),(90,0),(100,0)] at tolerance 1. The two traces coincide. Starting at hint 0 the 25-percent search window only looks near the beginning of the flattened cubic, so the sample at x=90 fails. On curved runs with uneven sample spacing this can cause redundant splits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the nearest-edge window assumes bounded progress between samples
- confidence: sure

## Fairing can rotate an incoming handle
- where: packages/geom/src/paths/fairing.ts:97 (fairOne)
- scenario: Fair (0,0) with incoming handle (-1,0.0005), outgoing handle (1,0), and neighboring bare anchors at (-3,4) and (3,1). The smoothness predicate accepts the near-collinear handles and the unequal control offsets trigger an edit. The incoming handle is rebuilt on the exact opposite ray of the outgoing handle, changing the incoming tangent even though fairing promises to preserve each direction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: both handles are rebuilt using the outgoing unit vector
- confidence: sure

## Add Extrema inserts an anchor where the coordinate never turns
- where: packages/geom/src/paths/extremaAnchors.ts:25 (segmentExtremaTs)
- scenario: Request x extrema on the cubic from (0,0) to (1,3) with controls (1,1) and (0,2). The x derivative is 3(1 − 2t)², so x increases through t=0.5 without an extremum there. The repeated derivative root is deduplicated into one result, and Add Extrema inserts an unnecessary anchor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stationary derivative roots are treated as turns without distinguishing double roots
- confidence: sure

## Add Extrema reports a cusp anchor as smooth even though its handles collapse
- where: packages/geom/src/paths/extremaAnchors.ts:54 (addExtremaAnchors)
- scenario: Split the cubic with endpoints both at (0,0) and controls both at (100,0). At its x extremum t=0.5 the curve reverses direction, and both split handles are exactly at the new anchor (75,0). The smoothness predicate rejects both collapsed handles and the path has a cusp there, contrary to the documented guarantee that each added anchor is smooth. Smoothing it would require changing the shape, so the guarantee needs to account for cusps.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the smooth-anchor guarantee assumes nonzero derivative at the extremum
- confidence: sure

## A Knead dab can miss a long curve that crosses the brush
- where: packages/geom/src/paths/kneadPath.ts:112 (cubicUnder)
- scenario: Use a radius-1 brush centered at (50,1.2) on a cubic from (0,0) to (100,0) with controls (100/3,0.5) and (200/3,0.5). The midpoint (50,0.375) is inside the brush, but the control polygon exceeds the chord length by less than 0.01. The chord test misses the brush and the long segment is never split or moved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: control-polygon length excess is used as a bound on lateral error
- confidence: sure

## Knead can leave the edge under the center of the brush untouched
- where: packages/geom/src/paths/kneadPath.ts:77 (refine)
- scenario: Dab at the midpoint of a 30-unit straight segment with radius 10, finite detail 40, and nonzero delta. The entire center of the dab falls on the edge, but the segment meets the detail cutoff and neither endpoint is in range. No point is moved, even though the point at the center is supposed to receive the full displacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the density cutoff can leave no movable anchor on a hit segment
- confidence: sure

## Growing oppositely wound shapes can cut an empty band where they meet
- where: packages/geom/src/paths/growRegion.ts:72 (growRegion)
- scenario: Grow two disjoint 10-by-10 squares with opposite windings spanning x=0…10 and x=12…22, both y=0…10, by 2 units. Each is offset outward, but the output preserves opposite windings. At (11,5) the expanded squares cancel under nonzero fill, leaving a gap where their union should fill.
- evidence: read
- severity: high
- fix:
- size: design
- cause: outward normals are chosen independently while the output retains incompatible fill windings
- confidence: sure

## Rounded corners can exceed the requested offset tolerance
- where: packages/geom/src/paths/growRegion.ts:241 (arc)
- scenario: Grow a square by 100 units with a round join and tolerance 0.001. Each right-angle join uses one standard quarter-circle cubic, which at cubic parameter 0.25 sits about 0.026 units outside the radius-100 circle. Reducing tolerance subdivides offset segments but never subdivides the corner arc.
- evidence: read
- severity: low
- fix:
- size: function
- cause: round-join subdivision uses sweep alone
- confidence: sure

## Fitting a near-complete circular turn changes the requested endpoint tangents
- where: packages/geom/src/paths/eulerSpiral.ts:65 (fitEulerSegment)
- scenario: Fit chord-relative end angles of −175° and +175° with zero higher terms. A constant-curvature circular arc turning 350° fits exactly and has a nonzero chord. The fitter clamps to −171° and +171° before solving, silently returning a different tangent at both ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a fixed angle clamp excludes valid circular solutions
- confidence: sure

## Retracting a small nonzero handle can silently discard the edit
- where: packages/geom/src/paths/handleEdits.ts:19 (retractHandles)
- scenario: Retract a cubic's control at (0, 5e-10) on an anchor at (0,0), using path coordinates at that scale. The control is deleted from the anchor model, but the absolute comparison treats it as already retracted and returns false. The editAnchorSet caller then discards the change and the encoded control remains off the anchor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absolute comparison threshold masks a nonzero displacement
- confidence: sure

## Growing a self-crossing contour can shrink one of its filled lobes
- where: packages/geom/src/paths/growRegion.ts:50 (growRegion)
- scenario: Grow the closed bow tie M0 0 L10 10 L0 10 L10 0 Z by 1. Under nonzero fill both lobes are filled, but their signed areas cancel, so the sole contour uses sigma +1 on every edge. The horizontal edge at y=0 is moved to y=1, into its filled lobe. Near its midpoint (5,0.25) the grown result loses points from the original fill.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a single winding sign is applied to edges with different inside sides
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
