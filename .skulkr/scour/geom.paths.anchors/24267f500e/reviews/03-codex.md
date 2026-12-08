## Segment picking rejects presses outside the anchor hit radius
- where: packages/geom/src/paths/anchorEdits.ts:224 (segmentAt)
- scenario: Press at (4,4) beside a line from (0,0) to (30,0) with tolerance 5. The press is 4 pixels from the line and about 5.66 pixels from its nearest anchor, but the function rejects it because the projected point (4,0) is 4 pixels from the anchor. The press should hit the segment since it falls outside both anchor hit radii.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint exclusion measures from the projection instead of the press
- confidence: sure

## Writing an unchanged handle angle can move the opposite handle
- where: packages/geom/src/paths/anchorFields.ts:97 (writeAnchorField)
- scenario: At (0,0), give a smooth anchor an outgoing handle at (0,10) and an incoming handle at (0,-20). Apply `{ by: 0 }` to outAngle. Rebuilding the outgoing point with cosine at -90 degrees introduces a nonzero x, so the exact comparison queues a drag and mirrors the incoming handle to length 10. A zero offset should leave both handles unchanged and return false.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: polar round-trip precedes no-op detection
- confidence: sure

## Reversing a two-anchor closed contour leaves anchor directions unmarked
- where: packages/geom/src/paths/anchorOrigins.ts:124 (runsBackward)
- scenario: Reverse a closed two-anchor contour with distinct cubic segments in each direction using `reverseSubpaths` inside `editAnchorSetTracked`. The anchor order is still A,B, so both A→B and B→A score as forward despite each anchor's incoming and outgoing sides swapping. The origin flags should mark both anchors reversed so direction-dependent per-anchor values follow the edit.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathStructure.ts
- size: design
- cause: cyclic neighbor order cannot distinguish direction with two anchors
- confidence: sure

## A single-anchor cubic loop can be serialized but cannot be picked or split
- where: packages/geom/src/paths/anchors.ts:270 (segmentEnds)
- scenario: Decode `M0 0 C100 100 -100 100 0 0 Z`. The closing endpoint folds into the first anchor, leaving one closed anchor with both handles. Encoding emits the visible cubic loop, but looking up segment (0,0) returns null, so nearest-segment picking finds nothing and direct insertion on the visible segment returns -1.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closing-segment lookup requires two anchors even for a nondegenerate self-loop
- confidence: sure

## Shrinking a fully selected single-anchor loop clears its selection
- where: packages/geom/src/paths/anchorSelection.ts:31 (neighbors)
- scenario: Select the only decoded anchor of `M0 0 C100 100 -100 100 0 0 Z` and shrink. Both neighbors are reported missing, so the selection is cleared. The documented closed-contour rule should keep the fully selected run because it has no edge.
- evidence: read
- severity: low
- fix:
- size: line
- cause: singleton closed subpaths are treated as having open ends
- confidence: sure

## Coincident anchors can hide a valid path symmetry
- where: packages/geom/src/paths/anchorSymmetry.ts:69 (anchorSymmetry)
- scenario: Reflect `M0 0 L10 0 M0 0 L-10 0` across the y axis. The two subpaths exchange places, but the greedy match pairs each coincident move anchor with itself. The subsequent connectivity check fails and returns null even though swapping the two move anchors makes every segment land on its reflected segment.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: first-match anchor assignment does not use connectivity or retry alternatives
- confidence: sure

## Bending one side of a two-anchor mirrored lens fails to bend its reflected side
- where: packages/geom/src/paths/anchorSymmetry.ts:266 (bendSegmentSymmetric)
- scenario: Use `M0 0 C3 5 7 5 10 0 C7 -5 3 -5 0 0 Z` with reflection across the x axis. Both anchors are fixed and each handle maps to the opposite side. Bend the upper segment upward at its midpoint. The code sees that each fixed anchor still follows the other and maps the changed handles back to themselves, averaging away the vertical drag while leaving the lower segment unchanged. The two segments should bend in opposite vertical directions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: next-anchor order alone cannot identify the reflected segment of a two-anchor contour
- confidence: sure

## Reversing an open path with coincident anchors loses their distinct values
- where: packages/geom/src/paths/anchorOrigins.ts:170 (editAnchorSetTracked)
- scenario: Reverse `M0 0 L10 0 L0 0` through `reverseSubpaths` with three distinct per-anchor colors. Reversal makes copies and both endpoints resolve to the first point at (0,0), so remapping takes origins [0,1,0] instead of [2,1,0]. The previous last endpoint's color disappears.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathStructure.ts
- size: function
- cause: coordinate-only fallback keeps just the first origin at a location
- confidence: sure

## A field edit blocked by symmetry reports that the anchor moved
- where: packages/geom/src/paths/anchorSymmetry.ts:161 (translateEachSymmetric)
- scenario: Select an anchor on the y-axis mirror and type an x offset of 10. Averaging the offset with its reflected image produces (0,0), but `translateAnchorBy` returns true for that zero move. As a result `writeAnchorField` reports a change and its tracked edit can proceed even though symmetry held the anchor and its handles in place.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: change status records anchor existence after projecting the delta
- confidence: sure

## An already-satisfied selected coordinate can be overwritten by a symmetry image
- where: packages/geom/src/paths/anchorFields.ts:82 (writeAnchorField)
- scenario: Select both ends of a horizontal line from (-10,0) to (10,0) mirrored across x=0 and set x to 10. Only the left anchor enters the delta map, so the right anchor is treated as unselected and moved to -10 as its image. Both selected anchors were asked to take x=10, and the enrolled selection is supposed to take precedence over image moves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection membership is dropped when a requested coordinate already matches
- confidence: sure

## An implicit leading anchor borrows the first explicit endpoint's origin
- where: packages/geom/src/paths/anchorOrigins.ts:49 (heldBy)
- scenario: Supply a raw polygon command stream containing only L to (10,0), which the decoder supports by opening at (0,0). The synthetic index walk gives both the implicit start and the explicit end point index 0. A tracked edit re-encodes an explicit M and gives it the old endpoint's per-point and per-anchor data, although there was no old point entry for the start.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synthetic pen starts at zero, which is also a valid point index
- confidence: sure

## Files read

packages/geom/src/paths/anchorBrush.ts
packages/geom/src/paths/anchorEdits.ts
packages/geom/src/paths/anchorFields.ts
packages/geom/src/paths/anchorOrigins.ts
packages/geom/src/paths/anchorSelection.ts
packages/geom/src/paths/anchorSymmetry.ts
packages/geom/src/paths/anchorValues.ts
packages/geom/src/paths/anchors.ts
<!-- done: 11 findings, files read: 8 -->
