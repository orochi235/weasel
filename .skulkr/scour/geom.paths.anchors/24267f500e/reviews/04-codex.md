## Segment picking rejects presses outside the anchor hit radius
- where: packages/geom/src/paths/anchorEdits.ts:224 (segmentAt)
- scenario: For a line from (0,0) to (100,0), press at (4,4) with a 5px tolerance. The press is 4px from the line and more than 5px from either endpoint, but the function returns null because the projected point (4,0) is within 5px of the first endpoint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint distances measured from the projection
- confidence: sure

## Re-entering a handle length can change the opposite handle
- where: packages/geom/src/paths/anchorFields.ts:118 (handleTarget)
- scenario: At (0,0), take a smooth anchor with an outgoing handle at (0,1) and an incoming handle at (0,-2). Write the outgoing length of 1 that readAnchorFields just returned. Polar reconstruction introduces a tiny nonzero x because the cosine of the floating-point representation of π/2 is nonzero. The write treats the edit as a move and replaces the incoming handle with one near (0,-1). Re-entering the current value should leave both handles as they were.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: polar reconstruction of unchanged field values
- confidence: sure

## Inserting at an existing point can copy an unrelated anchor's values
- where: packages/geom/src/paths/anchorOrigins.ts:183 (editAnchorSetTracked)
- scenario: Split the line from (0,0) to (10,0) at its midpoint while a separate subpath has an anchor at (5,0). The new anchor copies the other subpath's values. It should blend the two line endpoints and carry the made flag.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: design
- cause: coordinate matching cannot distinguish insertion from copying
- confidence: sure

## Editing a closed curve overwrites the value at its closing endpoint
- where: packages/geom/src/paths/anchorValues.ts:37 (anchorOriginsOf)
- scenario: Assign different per-anchor colors to the M and the final C ending at that same point, using the separate entries counted by countPathAnchors. Translate an unrelated anchor and remap the colors. The final C still exists but its origin now points to M, so the closing segment loses its previous endpoint color.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts
- size: design
- cause: provenance conflates the two seam commands
- confidence: sure

## Reversing a two-anchor closed curve leaves its origins marked forward
- where: packages/geom/src/paths/anchorOrigins.ts:126 (runsBackward)
- scenario: Reverse a closed two-anchor lens and swap each anchor's distinct handles. In the old walk each anchor follows the other, so every step scores forward on the reversed walk too. Consumers receive the same reversed flags as for an unchanged traversal.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reversal inferred solely from anchor adjacency
- confidence: sure

## A one-anchor cubic loop has no editable segment
- where: packages/geom/src/paths/anchors.ts:270 (segmentEnds)
- scenario: Decode M 0 0 C 30 0 30 30 0 0 Z. The endpoint folds into M, leaving one anchor with two controls. The loop still renders, but nearestSegmentT reports no segment and insertAnchorOnSegment refuses its only segment.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closing segment requires distinct anchor indices
- confidence: sure

## Coincident anchors can hide an exact symmetry between subpaths
- where: packages/geom/src/paths/anchorSymmetry.ts:65 (anchorSymmetry)
- scenario: Reflect M 0 0 L 10 0 M 0 0 L -10 0 across x=0. The two subpaths are exact images, but the pairing fixes both anchors at (0,0) individually and then fails segment validation. Pairing the two starts with each other satisfies both the point and segment checks.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: anchor pairing commits before validating connectivity
- confidence: sure

## Bending a mirrored two-anchor lens can move handles on its other side
- where: packages/geom/src/paths/anchorSymmetry.ts:266 (bendSegmentSymmetric)
- scenario: Use a closed lens with endpoints (-10,0) and (10,0), top controls (-6,-5) and (6,-5), and bottom controls (6,5) and (-6,5). Reflect across x=0 and bend the top at its midpoint. The reflection maps the top to itself in reverse. Because each endpoint is the other's next anchor, the function treats the reflection as forward and writes top handle images into the bottom curve.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint adjacency alone cannot orient a two-anchor segment
- confidence: sure

## Coincident controls on a mirror axis can receive the wrong handle pairing
- where: packages/geom/src/paths/anchorSymmetry.ts:46 (landing)
- scenario: Use an open symmetric arch with endpoints (-10,0) and (10,0) and a middle anchor (0,10) whose two cubic controls are both at (0,10). Reflection across x=0 swaps the spans, yet the middle controls are paired side for side. Dragging one middle control vertically leaves its reflected control behind and breaks symmetry.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: handle orientation chosen before validating segment correspondence
- confidence: sure

## Deleting an open endpoint leaves a handle on a segment that no longer exists
- where: packages/geom/src/paths/anchorEdits.ts:280 (deleteAnchorsAt)
- scenario: Decode an open two-cubic path with three anchors, then delete the first anchor. Reading fields for the new first anchor still exposes its incoming control from the removed cubic. Writing that field reports success, but serializing the set drops the edit because an open path has no incoming segment at its first anchor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint deletion leaves detached controls in the anchor model
- confidence: sure

## A symmetry-blocked coordinate entry reports a successful move
- where: packages/geom/src/paths/anchorFields.ts:85 (writeAnchorField)
- scenario: Set x to 5 for an anchor at (0,0) fixed by reflection across x=0. The symmetry projects the requested delta to zero. translateEachSymmetric still calls translateAnchorBy and returns true, so the field reports that an anchor moved and an edit callback can commit unchanged geometry.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorSymmetry.ts
- size: line
- cause: translating a valid anchor by zero counts as a change
- confidence: sure

## Reversing copied anchors merges the origins of coincident controls
- where: packages/geom/src/paths/anchorOrigins.ts:173 (editAnchorSetTracked)
- scenario: Give the middle anchor of an open two-cubic path distinct skin weights on its incoming and outgoing controls, both located at that anchor. Reverse with reverseAnchors, which copies both controls. The outgoing control overwrites the incoming control in the coordinate map, so both reversed controls receive the old outgoing weight and a later deformation loses the old incoming weight.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: coincident incoming and outgoing controls share one provenance key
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

<!-- done: 12 findings, files read: 8 -->
