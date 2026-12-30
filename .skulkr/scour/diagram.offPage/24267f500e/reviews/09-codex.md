## Unlocking an ancestor can leave a cross-page connector whole
- where: packages/diagram/src/offPage/install.ts:59 (reached)
- scenario: Group an unsplit connector under a locked group while its endpoints are independent shapes. Move an endpoint to another page, then unlock the group. The move reaches the connector but skips it while locked. Unlocking reaches neither endpoint nor the connector ID, so the connector stays whole until a separate edit touches it or an endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reachability walks endpoint ancestry but omits connector ancestry
- confidence: sure

## Off-page tags with no dependency escape orphan cleanup
- where: packages/diagram/src/offPage/reconcile.ts:30 (indexOffPageTags)
- scenario: Clear a tag's dependency list in a scene edit while retaining its tag data. The node is still painted as a tag and cannot be followed. Reconciliation inserts a replacement for the now-unrepresented end and leaves the original, even after its connector subsequently disappears. The original should be deleted as a stray.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a recognized tag without an owner is skipped
- confidence: sure

## A tag skipped during a join survives after it is unlocked
- where: packages/diagram/src/offPage/install.ts:59 (reached)
- scenario: Lock the to-tag of a split connector, move its far endpoint back to the same page, then unlock the tag. The join removes the split and the unlocked tag. The formerly locked tag still indexes under a valid connector, and the unlock only reaches the tag ID. It remains in the scene at its authored pose because the joined connector has no second subpath.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tag edits do not reach their owning connector
- confidence: sure

## Following a locked split can fit the endpoint's old page
- where: packages/diagram/src/offPage/follow.ts:43 (offPageTargetOf)
- scenario: Split a connector between pages one and two, lock the connector, then move its far endpoint to page three. The edit pass preserves the locked connector's split. Following its near tag selects the endpoint on page three and fits page two, leaving the selected endpoint outside the view at ordinary zoom.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: navigation reads the cached split page alongside the live endpoint
- confidence: sure

## An in-flight label drag can commit a station from its previous connector
- where: packages/diagram/src/moveLabelAction.ts:96 (labelNow)
- scenario: Start dragging an edge label and retarget its dependency to a different edge before releasing. Both connectors still exist and are editable. The handle previews and commits a station computed on the old edge, while the label's derivation now places it on the new edge.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the drag rechecks existence and editability but never rechecks the label's edge dependency
- confidence: sure

## A controlled selection can miss a node that becomes selectable
- where: packages/diagram/src/mirrorSelection.ts:37 (useMirroredSelection)
- scenario: Mount DiagramView with selection set to a node ID while its specs are still loading. The scene removes the missing ID from the requested selection. Supply specs containing the node while keeping the prop at that ID. The hook already recorded the same key for the same store, so the node never becomes selected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the desired selection is recorded as pushed even when the store rejects it
- confidence: sure

## Mirrored node ports stay on their original faces
- where: packages/diagram/src/ports.ts:179 (placerOf)
- scenario: Give a rectangular participant a horizontal reflection through RectPose.transform, as a flip can do, and connect to its named east port. The renderer transforms that anchor to the opposite side. The port resolver reads only rotation, so the grip and routed endpoint stay on the east side and point east.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layoutFrame.ts
- size: design
- cause: port points and directions omit the pose's affine transform
- confidence: sure

## Facing can prefer a less aligned port over the most aligned one
- where: packages/diagram/src/ports.ts:130 (facing)
- scenario: Ask for the port toward (2000, 0) between an east-facing port at (0, 0) and a port at (1000, 0) whose unit normal has x component 0.9995. The fully aligned port scores 0.998 while the angled port scores 0.9985. Distance decides despite the directions being unequal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: distance is a weighted penalty instead of a tie-break
- confidence: sure

## Text marks lose their attachment when their node turns
- where: packages/diagram/src/marks.ts:198 (markSpecs)
- scenario: Put a text mark at the top-left of a rectangular node and rotate the node 180 degrees in the scene. That point on the node moves to the bottom-right, but the separate text mark stays at the unturned top-left. The anchor derivation uses the dependency's box coordinates without carrying the attachment through its turn.
- evidence: read
- severity: medium
- fix: packages/diagram/src/clusterBox.ts
- size: function
- cause: the dependency anchor is evaluated in the unturned box and used as a world point
- confidence: sure

## Edge overlays ignore the frame that turns their route
- where: packages/diagram/src/overlays.tsx:49 (worldRectOf)
- scenario: Give a derived connector a pose with a nonzero rotation around a pivot away from its route midpoint. The render walk turns the route through that pose. A centered overlay still follows the original midpoint because it samples the raw derived path and returns before the drawn-frame handling used for other targets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: path sampling bypasses the painted pose and derived frame
- confidence: sure

## Padding or border changes can leave an overlay at its old position
- where: packages/diagram/src/overlays.tsx:104 (useOverlayPlacement)
- scenario: Center an overlay whose content has a fixed-size box, then increase the overlay wrapper's padding or border in CSS while the diagram is idle. Placement uses offsetWidth and offsetHeight, which grow, but its resize observer watches only the content box. The center remains offset until another canvas paint or content resize.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the observer watches a different box than placement measures
- confidence: sure

## Children consumed by a composite still expose live ports
- where: packages/diagram/src/portLayer.ts:73 (sceneParticipants)
- scenario: Put diagram participants under a core boolean group that consumes its children. The render walk suppresses those children. The port source checks hidden and locked flags but omits the drawn-parts gate, so the children's grips still paint and can claim a press over the composite.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: port visibility omits consumption by ancestors
- confidence: sure

## A retained from-tag can jump to the other end of a joined connector
- where: packages/diagram/src/offPage/tag.ts:121 (offPageTagDerivePose)
- scenario: Lock the from-tag and move the far node back to the same page. The pass joins the connector and leaves its locked tag. The derived pose treats the whole connector's first subpath as a from-stub and puts the tag past the far endpoint instead of recognizing that the stub is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subpath zero is treated as a stub without checking the connector's split state
- confidence: sure

## Hiding a node leaves its text marks visible
- where: packages/diagram/src/marks.ts:181 (markSpecs)
- scenario: Build a diagram node with both an SVG mark and a text mark, then hide the node with scene.setHidden. The SVG child is hidden with it. The text mark is a separate follower, so its text remains visible at the hidden node's former outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the text mark does not inherit the node's visibility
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

<!-- done: 14 findings, files read: 25 -->
