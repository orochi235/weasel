## Segment picking discards a valid span when the closest span is excluded near its endpoint
- where: packages/geom/src/paths/anchorEdits.ts:219 (segmentAt)
- scenario: With a 5 px segment tolerance and a 1 px endpoint tolerance, put an open segment endpoint at (0,0) and cross nearby with a separate horizontal segment from (-20,2) to (20,2). Picking (0,0) returns null after rejecting the first span's endpoint, although the second span qualifies at distance 2. The closest eligible span should be returned.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: endpoint filtering after nearest-span selection
- confidence: sure

## A selected handle already at the typed value can be overwritten by a symmetry image
- where: packages/geom/src/paths/anchorFields.ts:99 (writeAnchorField)
- scenario: Reflect an open cubic about x=0 to get a second subpath walking in the same direction under the reflection. Select both start anchors, whose out handles sit at x=-4 and x=4, and set outX to 4. The handle at x=4 is omitted from the direct edit and receives the reflected target x=-4. Both direct selections should keep the typed target, as they do for position fields.
- evidence: read
- severity: medium
- size: function
- cause: dropping unchanged direct targets before symmetry expansion
- confidence: sure

## Recreating coincident anchors can copy provenance from the wrong subpath
- where: packages/geom/src/paths/anchorOrigins.ts:234 (editAnchorSetTracked)
- scenario: Use two separate open strokes starting at the same point with different point weights. In an edit callback replace the second stroke's anchors with fresh object copies at the same positions. With no retained object to establish scope, the second stroke's first anchor takes the first stroke's origin, although it stayed in the same subpath and place.
- evidence: read
- severity: medium
- size: function
- cause: global coordinate fallback when all objects are copied
- confidence: sure

## Scissors replaces the original closing endpoint's data with the start point's data
- where: packages/geom/src/paths/anchorEdits.ts:314 (openSubpathAt)
- scenario: Build a closed cubic loop whose final cubic ends on its first point, with distinct point weights or vertex colors at the stored M and the closing C endpoint. Cut at that first anchor. The final C still exists as the terminal span of the open path, but its endpoint is now a different anchor object. Both new endpoints map to M, losing the original terminal value. Opening at this seam should preserve the separately stored endpoint value.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts
- size: function
- cause: cut endpoint loses closing point identity
- confidence: sure

## Reversal metadata is lost when surviving anchors are separated in the original walk
- where: packages/geom/src/paths/anchorOrigins.ts:154 (runsBackward)
- scenario: In one tracked edit reverse a five-anchor open polyline, then delete the interior anchors at the original indices 1 and 3. The survivors walk in order 4, 2, 0. None of these pairs was immediately adjacent before the edit, and there are no handles to resolve the tie, so none of the survivors is marked reversed. A caller carrying asymmetric left and right stroke widths needs the reversal flag for those anchors.
- evidence: read
- severity: medium
- size: function
- cause: direction detection requires immediate old neighbors
- confidence: sure

## Symmetric handle edits report a change when the projection leaves every handle in place
- where: packages/geom/src/paths/anchorSymmetry.ts:185 (moveHandlesSymmetric)
- scenario: Reflect a horizontal cubic across y=0, which fixes its endpoints and same-side handles. Drag an out handle from (3,0) to (3,2). Projection puts it back at (3,0) and the geometry stays identical, yet the edit returns true and replaces the handle object. A caller using the boolean to skip an unchanged path commit should get false.
- evidence: read
- severity: low
- size: function
- cause: return value checks target presence instead of movement
- confidence: sure

## Reordering symmetric handle moves changes the target of an unselected handle
- where: packages/geom/src/paths/anchorSymmetry.ts:175 (moveHandlesSymmetric)
- scenario: Use three rotational copies of an open cubic under 120-degree rotations, select the start of two copies and set their out-handle x to the same absolute value. Each selected handle produces an image for the third, unselected one. These images generally differ, and whichever selected anchor appears first in the iterable determines the third handle's target. Swapping the selection order changes the geometry despite the documented order independence.
- evidence: read
- severity: medium
- size: function
- cause: first image wins when direct moves share an orbit
- confidence: sure

## A newly added seam handle inherits an old encoding-only control point
- where: packages/geom/src/paths/anchorOrigins.ts:63 (heldBy)
- scenario: Drag the last anchor of a closed path onto its first where the span into the last anchor is curved. The writer spells out the straight seam as a cubic with endpoint controls, which the normal decoder removes. With distinct per-point values, drag the first anchor's previously absent in handle to bend that seam using moveHandleTo. Tracking assigns the new handle the old encoding-only control's value rather than its anchor's value, despite the documented rule for newly added handles.
- evidence: read
- severity: medium
- size: function
- cause: index walk records handles stripped by the geometry walk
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
