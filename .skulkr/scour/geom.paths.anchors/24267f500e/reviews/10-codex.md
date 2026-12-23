## An endpoint-excluded segment can hide an eligible segment
- where: packages/geom/src/paths/anchorEdits.ts:226 (segmentAt)
- scenario: For two horizontal open segments from (0,0) to (20,0) and from (-10,3) to (20,3), query (1,0) with a tolerance of 4. The first segment wins the distance search and then fails the endpoint check, so the function returns null even though the second segment is within tolerance and its endpoints are outside the exclusion radius.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: endpoint filtering after nearest-segment search
- confidence: sure

## A selected handle already at the typed value can be overwritten by a symmetry image
- where: packages/geom/src/paths/anchorFields.ts:99 (writeAnchorField)
- scenario: Use a vertical mirror on two reflected open curves traversed in the same direction, with outgoing handles at x=-5 and x=5. Select both and set outX to 5. The left handle moves to 5 and its image overwrites the right handle with -5, although the right handle was explicitly selected and already had the requested value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchanged handle targets omitted from explicit moves
- confidence: sure

## Cutting at the start of a closing cubic loses the closing endpoint's data
- where: packages/geom/src/paths/anchorOrigins.ts:261 (writeTrackedAnchors)
- scenario: Give the initial M and the final C of a closed cubic loop different vertex colors or skin weights, then cut at the first anchor with openSubpathAt. The open path still starts at the M and ends at the same C endpoint. The duplicated start and end are now different anchors, so the end takes the M's origin and loses its own value. The cut should preserve both original point values.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: design
- cause: closing endpoint provenance depends on writing one anchor twice
- confidence: sure

## Splitting a closing cubic blends against the move point's values
- where: packages/geom/src/paths/anchorOrigins.ts:115 (blended)
- scenario: In M 0 0 L 20 0 C 20 10 0 10 0 0 Z, give the M and L black vertex colors and the closing C endpoint white. Insert at the closing cubic's midpoint. The new vertex gets black because its forward neighbor resolves to the M, although the segment being split goes from black to white and its midpoint should blend those two values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the seam neighbor's separate closing endpoint index is ignored
- confidence: sure

## An inserted anchor can inherit an unrelated coincident anchor's data
- where: packages/geom/src/paths/anchorOrigins.ts:235 (editAnchorSetTracked)
- scenario: In an open path with anchors (-10,0), (10,0), (0,10), and (0,0), insert at the midpoint of the first edge. The new anchor at (0,0) gets the last anchor's vertex color and is treated as a kept anchor. Its color should blend the two endpoints of the edge being split.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: design
- cause: coordinate equality substitutes for edit provenance
- confidence: sure

## A handle move eliminated by symmetry reports a change
- where: packages/geom/src/paths/anchorSymmetry.ts:191 (moveHandlesSymmetric)
- scenario: Reflect an open horizontal cubic across its own axis, and move its start's outgoing handle perpendicular to the axis. The projection restores the handle's original coordinates. There is no opposite handle at that endpoint, so no coordinates change, yet the function returns true and a tracked edit can commit instead of skipping the no-op.
- evidence: read
- severity: low
- fix:
- size: function
- cause: success checks for valid input instead of changed coordinates
- confidence: sure

## Reversing a closed cubic leaves the seam's start and end values on the wrong sides
- where: packages/geom/src/paths/anchorOrigins.ts:261 (writeTrackedAnchors)
- scenario: Reverse a closed subpath with a curved first and last span, a red M, and a blue closing C endpoint. The reversed walk begins with the old last span and ends with the old first span, so it should begin blue and end red. The writer carries the M's red to the new M and the closing C's blue to the new closing C, changing both reversed spans' color gradients.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the closing endpoint origin is reused without considering reversal
- confidence: sure

## Conflicting images of selected handles depend on move order
- where: packages/geom/src/paths/anchorSymmetry.ts:161 (moveHandlesSymmetric)
- scenario: Use three open cubic subpaths related by 120-degree rotations. Move the first two corresponding outgoing handles to explicit positions that are not rotations of one another. Both generate different targets for the third handle. Reversing the input move order changes that third handle's position even though the explicit targets are identical and the API promises an order-independent result.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared image targets use first-writer precedence
- confidence: sure

## Files read

packages/geom/src/paths/anchorBrush.ts
packages/geom/src/paths/anchorEdits.ts
packages/geom/src/paths/anchorFields.ts
packages/geom/src/paths/anchorOrigins.ts
packages/geom/src/paths/anchorSelection.ts
packages/geom/src/paths/anchorSymmetry.ts
packages/geom/src/paths/anchorValues.ts
packages/geom/src/paths/anchorWrite.ts
packages/geom/src/paths/anchors.ts

<!-- done: 8 findings, files read: 9 -->
