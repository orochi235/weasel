## Unlocking a connector's parent can leave a cross-page connector unsplit
- where: packages/diagram/src/offPage/install.ts:59 (reached)
- scenario: Put a connector under a locked group separate from its endpoint shapes. Reparent one endpoint to another page while the group remains locked. The pass skips the locked connector. Unlock the group. The summary names the group, but the unsplit connector is only matched by its own id or its endpoints' ancestry, so unlocking never produces its two tags.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: eligibility ignores connector ancestors
- confidence: sure

## Unlocking a leftover tag does not remove it after its connector rejoins
- where: packages/diagram/src/offPage/install.ts:59 (reached)
- scenario: In the split fixture from reconcile.scene.test.ts, lock just the from tag and move the far endpoint back onto the near page. The edge rejoins and the locked tag is preserved. Now unlock that tag. Its id is in the edit summary, but the whole edge is skipped and the tag still has a valid owner, so neither reconciliation nor stray cleanup deletes it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: tag edits do not reach their owning connector
- confidence: sure

## Following a tag can fit the old page after the far shape moves
- where: packages/diagram/src/offPage/follow.ts:43 (offPageTargetOf)
- scenario: Split a connector from page 1 to page 2, lock the connector, and move its far shape to page 3. OffPageOps preserves the locked connector's split record. Following the near tag selects the shape now on page 3 but fits page 2, so the selected shape is outside the requested destination. Resolve navigation against the far shape's current page ancestry.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: navigation uses stored page instead of live page membership
- confidence: sure

## Retargeting a label during its drag commits placement relative to its former edge
- where: packages/diagram/src/moveLabelAction.ts:93 (labelNow)
- scenario: Start dragging a label on edge A, then change its scene dependency to a separate edge B while keeping A in the scene. The action keeps proposing a station from A and commits it to the label. Its derivation then applies that station to B, so the result jumps away from the preview. The drag should stop when the captured edge is no longer the label's dependency.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: current label validation omits its dependency
- confidence: sure

## Overlays miss padding-only and border-only size changes
- where: packages/diagram/src/overlays.tsx:104 (useOverlayPlacement)
- scenario: After a centered overlay is placed, a CSS state change increases its padding while its content box stays the same and the canvas stays idle. Placement uses offsetWidth and offsetHeight, but watchResize observes the content box by default. The overlay stays off-center until another canvas frame.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: observed box differs from measured box
- confidence: sure

## A controlled selection is lost when its target arrives in a later render
- where: packages/diagram/src/mirrorSelection.ts:38 (useMirroredSelection)
- scenario: Render DiagramView with selection set to a node id while its specs are loading. The scene rejects that id while it is missing. When the specs arrive with the node and the same selection prop, the hook has already recorded the prop as pushed and does not retry. The canvas remains deselected while the host is still requesting the node.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unsuccessful selection is recorded as applied
- confidence: likely

## Ports ignore a composed pose's affine transform
- where: packages/diagram/src/ports.ts:179 (placerOf)
- scenario: Place a 100-wide participant in a frame that mirrors it horizontally using transform [-1, 0, 0, 1]. Its east port should follow the painted east anchor to the left edge and point left. Rigid composition carries the mirror in the world pose's transform. The port placement reads only rotation and returns an east-facing port on the right, which feeds the port chrome and connector routing.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layoutFrame.ts
- size: design
- cause: port projection only handles rotation
- confidence: sure

## Distance can override a strictly better port facing
- where: packages/diagram/src/ports.ts:130 (facing)
- scenario: Choose between two ports facing toward a destination on a large diagram. One is exactly aligned and 1,000 units away. The other is 100 units away with alignment 0.9995. The respective scores are 0.999 and 0.9994, so the less aligned port wins although the documented rule only uses distance to break a tie.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: weighted distance substitutes for tie-break
- confidence: sure

## Renaming a page can discard the measurement used to size its existing tag
- where: packages/diagram/src/offPage/reconcile.ts:80 (keptTagOps)
- scenario: Build a paged diagram using diagramScene with a renderer-backed measure callback, then install the marker pass with default options. The initial tag is sized with the diagram's callback. Rename the far page. Reconciliation keeps the font and padding but sizes the new text using the default estimate, so a rename can leave the box too narrow for its text even with the same face.
- evidence: read
- severity: low
- fix: packages/diagram/src/dataPages.ts, packages/diagram/src/offPage/install.ts, packages/diagram/src/offPage/tag.ts
- size: design
- cause: initial and live tag measurement have separate sources
- confidence: sure

## An overlay on a rotated edge uses the unturned route midpoint
- where: packages/diagram/src/overlays.tsx:50 (worldRectOf)
- scenario: Give an edge mark its own rotation through the scene pose and pin an overlay to it. The drawn-bounds reader exposes the derived path and its paint frame separately. The overlay takes the midpoint directly from the path and returns before applying that frame. With a routed edge whose midpoint is away from the rotation pivot, the overlay appears away from the painted line.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: midpoint calculation skips the derived path's paint frame
- confidence: sure

## Files read

packages/diagram/src/marks.ts
packages/diagram/src/mirrorSelection.ts
packages/diagram/src/moveLabelAction.ts
packages/diagram/src/offPage/endBox.ts
packages/diagram/src/offPage/follow.ts
packages/diagram/src/offPage/install.ts
packages/diagram/src/offPage/pagedFixture.ts
packages/diagram/src/offPage/reconcile.ts
packages/diagram/src/offPage/split.ts
packages/diagram/src/offPage/tag.ts
packages/diagram/src/offPage/trait.ts
packages/diagram/src/offPage/useOffPageMarkers.ts
packages/diagram/src/onOutline.ts
packages/diagram/src/outline.ts
packages/diagram/src/overlays.tsx
packages/diagram/src/pageGraphs.ts
packages/diagram/src/passOrder.ts
packages/diagram/src/payload.ts
packages/diagram/src/pbt.fixture.ts
packages/diagram/src/placedChildren.fixture.ts
packages/diagram/src/polyline.ts
packages/diagram/src/portAffordance.ts
packages/diagram/src/portLabels.ts
packages/diagram/src/portLayer.ts
packages/diagram/src/ports.ts

<!-- done: 10 findings, files read: 25 -->
