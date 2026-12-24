## A replacement canvas never receives an unchanged controlled selection
- where: packages/diagram/src/mirrorSelection.ts:37 (useMirroredSelection)
- scenario: Replace the selection store while keeping selected="a". The new store starts empty and the effect never pushes "a" into it. Its subscriber also compares against the previous store's last known selection.
- evidence: read
- severity: medium
- fix: packages/diagram/src/mirrorSelection.ts
- size: function
- cause: synchronization keyed only by the controlled value
- confidence: sure

## Renaming a page replaces an off-page tag's authored paints
- where: packages/diagram/src/offPage/install.ts:94 (tagOps)
- scenario: Set a tag's fill opacity or give its background a gradient, then rename the far page. The pass rebuilds both paint objects from solid colors and discards the authored opacity or gradient. Only the text and its size need to change.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/install.ts
- size: function
- cause: retitling reconstructs the paint fields
- confidence: sure

## A node at a generated tag ID can be retexted or deleted
- where: packages/diagram/src/offPage/install.ts:79 (tagOps)
- scenario: Create a connector named "link" and an unrelated mark named "link/offpage-from", which is a valid scene ID. Splitting the connector overwrites that mark's data and size without installing the tag dependency or derivation. A subsequent join deletes the unrelated mark. The generated ID needs an ownership check and collision handling.
- evidence: read
- severity: high
- fix: packages/diagram/src/offPage/install.ts, packages/diagram/src/offPage/trait.ts
- size: design
- cause: generated ID treated as proof of ownership
- confidence: sure

## Removing one dependency from a split connector leaves its tags and reference active
- where: packages/diagram/src/offPage/install.ts:135 (offPageOps)
- scenario: Update a split connector's dependency list from two shape IDs to one while keeping both shapes in the scene. The connector is reached, but the pass skips it, preserving its split and both tags although it no longer has two ends. This stale connector also fails to reserve its reference when another connector splits in the same reconciliation.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/install.ts
- size: function
- cause: incomplete endpoints bypass reconciliation and reference accounting
- confidence: sure

## Following a stale tag can pass an undefined shape to a custom handler
- where: packages/diagram/src/offPage/follow.ts:42 (offPageTargetOf)
- scenario: Load a saved split edge and its tags, then change the edge's dependencies to contain only the source. Double-click its source tag. The action reports itself enabled and hands the custom follow callback a target whose node is undefined despite the string type. A tag with no far endpoint should decline the action.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/follow.ts
- size: line
- cause: unchecked dependency index
- confidence: sure

## Rounded custom polygon outlines attach ports to corners outside the painted shape
- where: packages/diagram/src/onOutline.ts:47 (flattenRings)
- scenario: Give a diagram node a unit-square polygon path with rounded corner specs and a northeast port. The renderer rounds off the corner while this walk uses the original vertex and returns the sharp corner as the attachment point. Resolve the same corner geometry the painter draws before casting the ray.
- evidence: read
- severity: medium
- fix: packages/diagram/src/onOutline.ts
- size: function
- cause: polygon corner specs omitted from flattening
- confidence: likely

## An upward-sloping wire can cross its perimeter port label
- where: packages/diagram/src/portLabels.ts:40 (portLabelBox)
- scenario: Put a labeled port at (100, 50) with a normal proportional to (1, -0.5) and a 60 by 12 label. The label starts at (104, 36) and ends vertically at 48, so the wire enters its near corner at (104, 48) and continues through the text box. The label placement should clear the actual departure ray.
- evidence: read
- severity: medium
- fix: packages/diagram/src/portLabels.ts
- size: function
- cause: dominant-axis placement ignores the other component of the heading
- confidence: sure

## Hiding a split connector leaves its tags visible and clickable
- where: packages/diagram/src/offPage/install.ts:86 (tagOps)
- scenario: Hide a split connector through its node's hidden field. Its tags are siblings with their own visibility and are still drawn and hittable. The edit pass never brings tag visibility into line with the connector.
- evidence: read
- severity: medium
- fix: packages/diagram/src/offPage/install.ts
- size: function
- cause: tag visibility is independent of its owning edge
- confidence: likely

## Files read

packages/diagram/src/marks.ts
packages/diagram/src/mirrorSelection.ts
packages/diagram/src/moveLabelAction.ts
packages/diagram/src/offPage/endBox.ts
packages/diagram/src/offPage/follow.ts
packages/diagram/src/offPage/install.ts
packages/diagram/src/offPage/pagedFixture.ts
packages/diagram/src/offPage/split.ts
packages/diagram/src/offPage/tag.ts
packages/diagram/src/offPage/trait.ts
packages/diagram/src/offPage/useOffPageMarkers.ts
packages/diagram/src/onOutline.ts
packages/diagram/src/outline.ts
packages/diagram/src/overlays.tsx
packages/diagram/src/passOrder.ts
packages/diagram/src/payload.ts
packages/diagram/src/pbt.fixture.ts
packages/diagram/src/polyline.ts
packages/diagram/src/portAffordance.ts
packages/diagram/src/portLabels.ts
packages/diagram/src/portLayer.ts
<!-- done: 8 findings, files read: 21 -->
