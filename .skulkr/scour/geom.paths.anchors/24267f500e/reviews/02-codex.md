## A nearer endpoint can hide an eligible segment under the pointer
- where: packages/geom/src/paths/anchorEdits.ts:218 (segmentAt)
- scenario: With tolerance 5, put an open line from (0,0) to (20,0) and a second from (-20,8.5) to (20,8.5). At (4,4), the pointer is more than 5 pixels from every anchor. The first segment's projection wins at distance 4 and is then rejected for being 4 pixels from its endpoint. The second line is 4.5 pixels away and its projected point is clear of both endpoints, but the function returns null.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: endpoint exclusion after single-winner search
- confidence: sure

## Re-entering a handle's length can resize its opposite handle
- where: packages/geom/src/paths/anchorFields.ts:121 (handleTarget)
- scenario: On an anchor at (0,0) with in-handle (0,6) and out-handle (0,-3), enter the displayed out length of 3 (or apply a length offset of 0). The trigonometric reconstruction adds a tiny nonzero x component, so the exact comparison treats it as a move and mirrors the in-handle to roughly (0,3). An unchanged field should leave both handles alone.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no-op values reconstructed through trigonometry
- confidence: sure

## A symmetric position field reports a change when the anchor stays put
- where: packages/geom/src/paths/anchorFields.ts:85 (writeAnchorField)
- scenario: Type x=5 on an anchor at (0,0) fixed by the reflection x→−x. The projected delta is (0,0), but translateAnchorBy returns true merely because the anchor exists and the field write reports a move. An edit callback using this result commits an unchanged path.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorSymmetry.ts
- size: line
- cause: projected zero delta counted as a change
- confidence: sure

## Cutting at a coincident anchor carries values from the wrong subpath
- where: packages/geom/src/paths/anchorOrigins.ts:170 (editAnchorSetTracked)
- scenario: Make two closed triangles sharing only their (0,0) vertex and assign that vertex weight 0.2 on the first triangle and 0.8 on the second. Cut the second triangle at its shared vertex with openSubpathAt. Both cut endpoints are new objects and the position map resolves both to the first triangle, so both receive 0.2 instead of 0.8.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: design
- cause: source identity lost at cut and recovered by position alone
- confidence: sure

## An implicit first anchor aliases the first stored point
- where: packages/geom/src/paths/anchorOrigins.ts:49 (heldBy)
- scenario: A command stream starting with L(10,0) has an implicit start at (0,0). The indexed decode returns point index 0 for both anchors even though only the endpoint is stored. Editing and re-encoding gives the new explicit M the endpoint's point values. For constraint remapping, anchorsBefore also maps both anchors back to the old endpoint, so a constraint on that endpoint can follow the start.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/pathConstraints.ts
- size: design
- cause: pre-command pen initialized to a valid point index
- confidence: sure

## Reversing a closed two-anchor curve loses the reversal marker
- where: packages/geom/src/paths/anchorOrigins.ts:126 (runsBackward)
- scenario: Reverse a closed oval drawn with two cubic arcs between its left and right anchors using reverseAnchors inside editAnchorSetTracked. For two closed anchors, the old successor and predecessor are the same anchor, so the forward test always wins. Both point origins lack reversed even though the incoming and outgoing handles traded places.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: traversal direction inferred from ambiguous endpoint adjacency
- confidence: sure

## Shrinking a fully selected one-anchor closed loop clears it
- where: packages/geom/src/paths/anchorSelection.ts:31 (neighbors)
- scenario: M(0,0) C(20,0,0,20,0,0) Z decodes to one closed anchor. Shrinking selection [0] returns [] because the helper treats both neighbors as missing. The entire closed loop is selected and has no edge, so [0] should survive.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closed singleton treated as having open ends
- confidence: sure

## A reflected pair of subpaths is rejected when they share an anchor
- where: packages/geom/src/paths/anchorSymmetry.ts:65 (anchorSymmetry)
- scenario: Reflect about x=0 two open polylines [(-10,0),(0,0),(-10,10)] and [(10,0),(0,0),(10,10)]. Each entire polyline maps onto the other. The first (0,0) is paired with itself because it is encountered first, and segment validation then rejects the transform without trying the other coincident anchor.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: greedy pairing commits before checking connectivity
- confidence: sure

## Coincident handles can be assigned the wrong sides by a reflection
- where: packages/geom/src/paths/anchorSymmetry.ts:46 (landing)
- scenario: Reflect the open polyline with anchors (-10,0), (0,0), (10,0) and both handles of the middle anchor at (0,0). Segment validation accepts the reversed mapping, but landing records the middle anchor as side-preserving because both sides have the same coordinate. Dragging its outgoing handle to (3,2) projects it to (0,2) and leaves the incoming handle at (0,0). The reflected incoming handle should instead follow to (-3,2).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handle-side pairing chosen independently of segment direction
- confidence: sure

## Bending a two-arc oval updates the wrong arc under reflection
- where: packages/geom/src/paths/anchorSymmetry.ts:266 (bendSegmentSymmetric)
- scenario: Take a closed two-anchor oval with endpoints (-10,0) and (10,0), upper cubic controls at y=6 and lower controls at y=-6. Reflection about y=0 fixes both endpoints and swaps the arcs. Bending the upper arc away from the axis at t=0.5 should bend the lower one by the reflected amount. Endpoint successor order matches in both directions, so the code averages the upper handles with their own reflected positions and leaves the lower handles untouched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment direction inferred from endpoint order alone
- confidence: sure

## A visible closed cubic loop has no editable segment
- where: packages/geom/src/paths/anchors.ts:270 (segmentEnds)
- scenario: M(0,0) C(20,0,0,20,0,0) Z decodes to a single closed anchor with two handles and encodes back into a visible cubic loop. segmentEnds rejects the closing segment because the subpath length is 1, so nearestSegmentT finds nothing on the curve and neither insertion nor bending can address it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: singleton closure excluded even when it has curve handles
- confidence: sure

## Typing a position can move a selected partner off the value it already has
- where: packages/geom/src/paths/anchorFields.ts:82 (writeAnchorField)
- scenario: Select both x-mirrored anchors at (-10,0) and (10,0) and type x=10. The right anchor already has that value, so it is omitted from deltas. The symmetric update treats it as an unselected image and moves it to x=-10, swapping the positions instead of setting both selected anchors to x=10 as the direct-selection precedence requires.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-offset selected anchors omitted from explicit targets
- confidence: sure

## A symmetric handle field edit depends on selection iteration order
- where: packages/geom/src/paths/anchorFields.ts:100 (writeAnchorField)
- scenario: Reflect two open vertical cubic segments at x=-10 and x=10 across x=0, with both segments oriented bottom to top and each first anchor's outgoing handle at the same x as its anchor. Select both first anchors and offset outX by 2. Writing in left-then-right order gives handle x coordinates (-12,12); reversing the selection iteration order gives (-8,8). Each write overwrites the previous source through its reflection even though both targets were explicitly selected.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorSymmetry.ts
- size: design
- cause: overlapping handle updates applied sequentially
- confidence: sure

## A path with asymmetric corner cuts is accepted as symmetric
- where: packages/geom/src/paths/anchorSymmetry.ts:42 (landing)
- scenario: Give a square a nonzero rounded corner at its upper left and leave its upper right sharp. With reflection across its vertical center, all raw anchor positions and handles match and the transform is accepted. The resolved outline does not match its reflection, so edits are mirrored even though the path is not its own image.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pairing ignores corner geometry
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

<!-- done: 14 findings, files read: 8 -->
