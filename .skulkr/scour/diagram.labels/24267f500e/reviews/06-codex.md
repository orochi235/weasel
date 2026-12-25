## Initial layout reserves route space for connectors with authored waypoints
- where: packages/diagram/src/fromData.ts:73 (graphEdgeOf)
- scenario: Build a layered diagram with a connector spanning several ranks and explicit waypoints. The graph never marks the connector authored, so layered inserts and spaces intermediate route slots even though authoredOver keeps the original route. Running layout again on the resulting scene marks that connector authored and skips those slots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing authored flag on the data-to-graph path
- confidence: sure

## A hidden or locked label can take the only layout slot for a visible editable label
- where: packages/diagram/src/graph.ts:198 (buildGraph)
- scenario: Put two middle labels on an edge and hide or lock the first in render order. Layout measures that first label and gives routesOf its id. routeWrites then either stations the hidden label or skips the locked label, and the visible editable second label cannot receive the allotted station.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layoutAction.ts, packages/diagram/src/routeWrites.ts
- size: design
- cause: label room is assigned before checking stationing eligibility
- confidence: sure

## Relayout reserves label space for obstacle-avoiding connectors that cannot use it
- where: packages/diagram/src/graph.ts:191 (buildGraph)
- scenario: Build a diagram with a long middle label on an avoid-routed connector. Initial layout excludes its label room, but relayout of the scene adds a dedicated label row because the connector has no authored waypoints. routeWrites will not station the label there because layoutWritesRoute rejects avoid routing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: room eligibility uses route ownership alone
- confidence: sure

## Header clicks follow the world bounding box instead of the rotated band
- where: packages/diagram/src/headerClick.ts:11 (onHeaderBand)
- scenario: Rotate a rectangular node with a header by 90 degrees. The visible band runs down a side, but only the top strip of the world AABB is considered a header. Clicking the middle of the band misses and clicking the top of the body can fire the header callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: header hit test runs in world AABB coordinates
- confidence: sure

## Releasing one diagram's image invalidates a bitmap still used by another diagram
- where: packages/diagram/src/imageRelease.ts:70 (useReleasedImages)
- scenario: Display the same renderer-minted bitmap source in two DiagramViews and remove the image from one. That view calls releaseImage, which retires the shared bitmap name and drops its renderer textures. The other view cannot reload the minted source from a URL and loses its picture.
- evidence: read
- severity: medium
- fix: packages/diagram/src/releaseOnUnmount.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: per-view ownership of globally shared image keys
- confidence: sure

## A drop refused on bare canvas hides its refusal reason
- where: packages/diagram/src/itemDrop.ts:114 (createItemDropAction)
- scenario: Set canDrop to return a refusal with a reason when target is null, such as an item that must go in a lane. Drag onto the bare canvas. Release correctly refuses the item but the overlay returns before showing the supplied reason.
- evidence: read
- severity: low
- fix:
- size: function
- cause: refusal feedback requires an outline target
- confidence: sure

## Nested edge labels put their drag hitboxes in the parent frame
- where: packages/diagram/src/labelDragLayer.ts:103 (shownLabels)
- scenario: Put a label node in a translated scene group and give it one edge dependency and labelDerivePose. The dependency is rebased for the label derivation, so documentPose gives the label's position in its parent frame. The layer registers that rect as a world-space region with no target transform. The cursor misses the displayed label and can pick it from the untransformed position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent-local pose used as world coordinates
- confidence: sure

## Reset label moves endpoint labels to the middle of the wire
- where: packages/diagram/src/labelCommands.ts:14 (draggedLabels)
- scenario: Drag the source or destination label of an edge carrying both an endpoint label and a middle label, select the edge, and invoke Reset label. The action resets the endpoint label to the generic middle placement, so it stays away from its original end and can overlap the middle label.
- evidence: read
- severity: medium
- fix: packages/diagram/src/moveLabelAction.ts
- size: function
- cause: one reset placement for all label roles
- confidence: sure

## Files read

packages/diagram/src/fromData.ts
packages/diagram/src/graph.ts
packages/diagram/src/grid.ts
packages/diagram/src/headerClick.ts
packages/diagram/src/historySteps.ts
packages/diagram/src/icons.gen.ts
packages/diagram/src/icons.table.ts
packages/diagram/src/imageRelease.ts
packages/diagram/src/index.ts
packages/diagram/src/itemDrop.ts
packages/diagram/src/itemDropTarget.ts
packages/diagram/src/keyedIndex.ts
packages/diagram/src/label.ts
packages/diagram/src/labelCommands.ts
packages/diagram/src/labelDragLayer.ts
packages/diagram/src/labelTrait.ts

<!-- done: 8 findings, files read: 16 -->
