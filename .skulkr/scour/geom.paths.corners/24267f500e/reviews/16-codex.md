## The closing-line alias reads sharp even when it names a visible cut
- where: packages/geom/src/paths/cornerSpec.ts:20 (cornerAt)
- scenario: On M0 0 L100 0 L100 100 L0 100 L0 0 Z, set a bevel of radius 10 at index 4 using withCorner. cornerFrameAt(path, 0) and resolveCorners see the bevel at the first point, but cornerAt(path, 0) returns null. The public reader for a cut should agree with the frame for either name of the corner.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cut lookup bypasses closing-line alias resolution
- confidence: sure

## A fully trimmed closing curve becomes a separate editable closing-line anchor
- where: packages/geom/src/paths/corners.ts:302 (emitContour)
- scenario: Resolve M0 0 L300 0 L0 100 C30 70 0 30 0 0 Z with a round corner of setback 200 at the first anchor. The closing run is fully consumed. The explicitClose test treats that folded cubic as an independently numbered line and emits an L of zero length just before the closing corner curve, adding a coincident anchor to the expanded path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closing-line preservation tests source identity without checking the segment kind
- confidence: likely

## Duplicate curved edges generate spurious crossings at subdivision points
- where: packages/geom/src/paths/crossingsAmong.ts:210 (split)
- scenario: Give crossingsAmong the cubic M0 0 C0 1 1 1 1 0 and the same curve's left half, M0 0 C0 .5 .25 .75 .5 .75, as can occur when one outline has an extra anchor on a copied edge. Adjacent flattened pieces of the coincident portion have nonparallel chords that meet at their common subdivision point. Refinement accepts the zero gap and keep emits crossings even though the edges only overlap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: accepting subdivision chord intersections without distinguishing coincident curves
- confidence: sure

## The drape band shortcuts a corner that becomes cut during an edit
- where: packages/geom/src/paths/drape.ts:219 (drapeBand)
- scenario: Measure anchors (0,0), (100,0), (200,0) with a positive bevel spec at the middle anchor. Then move the last anchor to (100,100) and draw a band with enough radius to span both segments. The live outline now has a bevel, but the band's original segment measure is interpreted over each trimmed run alone. The band skips the second run's start once a polyline is in progress and joins straight to its next sample. The displayed band should trace the live bevel and then the outgoing run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uncut measurement maps to the trimmed run alone
- confidence: sure

## A straight cubic with crossed handles misses shallow crossings
- where: packages/geom/src/paths/crossingsAmong.ts:84 (lineParameters)
- scenario: Intersect M0 0 C100 0 0 0 100 0 with M0 -.00001 C33 .00001 67 .00001 100 -.00001. The first cubic traverses a straight line monotonically, with a stationary point in the middle. The second crosses it twice. The crossed handles reject the first from the exact line solver, both pieces pass the flatness check, and the parallel chords return no hits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: control ordering used as a necessary test for monotone line travel
- confidence: sure

## Files read

packages/geom/src/paths/cornerShape.ts
packages/geom/src/paths/cornerSpec.ts
packages/geom/src/paths/corners.ts
packages/geom/src/paths/crossingsAmong.ts
packages/geom/src/paths/cubicContours.ts
packages/geom/src/paths/cubicMath.ts
packages/geom/src/paths/curvature.ts
packages/geom/src/paths/drape.ts
packages/geom/src/paths/drapeGeometry.ts

<!-- done: 5 findings, files read: 9 -->
