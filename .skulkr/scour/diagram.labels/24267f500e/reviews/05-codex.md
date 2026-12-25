## Distinct routes sharing a generated edge ID are silently collapsed
- where: packages/diagram/src/fromData.ts:195 (mainSpecs)
- scenario: Import two labeled connections with the same endpoints, ports and text. Give them different authored waypoints so they would draw on separate routes. Only the first is kept, although the two connections would not overlap and their scene IDs collide.
- evidence: read
- severity: medium
- size: function
- cause: duplicate check compares endpoint signatures without route or label placement
- confidence: sure

## Relayout reserves label space beside routes it cannot station
- where: packages/diagram/src/graph.ts:191 (buildGraph)
- scenario: Lay out a diagram with a long middle label on an avoid-routed edge with no authored waypoints. Initial diagramScene creation skips layout label room for this edge. Relayout includes the label in the graph because layoutOwnsRoute returns true for empty waypoints, so layered can reserve a label rank, but routeWrites skips both the waypoints and station for the avoid edge.
- evidence: read
- severity: medium
- size: line
- cause: route ownership confused with route write eligibility
- confidence: sure

## A rotated body's header is hit-tested at the top of its world bounding box
- where: packages/diagram/src/headerClick.ts:16 (onHeaderBand)
- scenario: Rotate a rectangular header-bearing node 90 degrees. Its header is now along the side, but clicking the top of the body can invoke onHeaderClick and clicking the middle of the visible header can miss.
- evidence: read
- severity: medium
- size: function
- cause: header test uses world AABB instead of body-local coordinates
- confidence: sure

## Dropping over a container header reports bare canvas
- where: packages/diagram/src/itemDropTarget.ts:58 (itemDropTargetAt)
- scenario: Drop a palette item on the visible header of a top-level container. bodyAt can identify the container, but the target calculation discards that hit and uses the insertion parent, whose body-box test excludes the header. The callback receives target null even though the pointer is over the container.
- evidence: read
- severity: medium
- size: line
- cause: visual drop target conflated with eligible insertion parent
- confidence: sure

## A drag can grab a label through a locked label drawn over it
- where: packages/diagram/src/labelDragLayer.ts:140 (draggableAt)
- scenario: Two edge label boxes overlap and the top label or its edge is locked. A press in the overlap can pick up the underlying editable label because the layer filters the locked label out before arbitration, even though shownLabelAt resolves the visible label and marks it uneditable.
- evidence: read
- severity: medium
- size: function
- cause: editability filtered before resolving visual overlap
- confidence: sure

## Resetting a dragged endpoint label moves it to the middle
- where: packages/diagram/src/labelCommands.ts:18 (draggedLabels)
- scenario: Create a DataEdge with an endLabels.to multiplicity, drag that label, select its edge, and invoke Reset label. The reset sends a null placement, so the default commit restores LABEL_PLACEMENT at the middle of the edge. The label should return to its destination endpoint, with its endpoint offset and inset.
- evidence: read
- severity: medium
- fix: packages/diagram/src/moveLabelAction.ts, packages/diagram/src/edgeLabel.ts
- size: function
- cause: one reset default for both middle and endpoint labels
- confidence: sure

## Releasing a shared runtime image retires the other view's source
- where: packages/diagram/src/imageRelease.ts:69 (useReleasedImages)
- scenario: Show an image generated with bitmapSrc in two DiagramViews, then replace the slot image in one. When the first view releases the old source, releaseImage retires its bitmap name globally. The remaining view still has that name in its specs and cannot reload it on the next draw, even if the owner still holds the bitmap.
- evidence: read
- severity: medium
- fix: packages/diagram/src/releaseOnUnmount.ts
- size: design
- cause: per-view ownership applied to globally named bitmap sources
- confidence: sure

## Layered layout overwrites an explicitly authored label station
- where: packages/diagram/src/fromData.ts:66 (labelRoomOf)
- scenario: Supply labelPlacement.at as { near: point } on an edge with no authored waypoints in a layered diagram with a routed label station. The graph treats every object station as layout-owned and authoredOver forwards the planned station, which replaces the supplied point. DataEdge documents that placements other than the default or 'mid' keep the supplied placement.
- evidence: read
- severity: medium
- fix: packages/diagram/src/graph.ts, packages/diagram/src/routeWrites.ts
- size: function
- cause: authored and layout-generated point stations treated alike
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
