## Closing one diagram can take away another diagram's held-over picture
- where: packages/diagram/src/imageRelease.ts:68 (releaseHeldImage)
- scenario: Two DiagramViews show the same URL A. One switches to a slow URL B and holds A as its previous image. Unmounting the other view calls the renderer's global releaseImage(A), which closes A everywhere. The still-mounted view loses its fallback or must decode it again while B loads, even though imagesNeeded still includes A there.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: per-view release of a shared cache entry
- confidence: sure

## A carried item can propose a container that the view's drop rules refuse
- where: packages/diagram/src/itemDropTarget.ts:75 (itemDropTargetAt)
- scenario: Give DiagramView a canReparent callback that refuses a full container, plus onDropItem. Carry an item over that container. The view installs its callback in the canDropInto dep, but the item action's target calculation invokes diagramDropParentAt without that dep. The preview and report name the full container where an insert governed by the view's rules would skip it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/itemDrop.ts
- size: function
- cause: omitted drop-rule dependency
- confidence: sure

## Palette drops can miss a transformed target
- where: packages/diagram/src/itemDropTarget.ts:74 (itemDropTargetAt)
- scenario: Drag a palette item over the visible end of a sheared rectangular shape in a diagram scene. The default target goes through bodyAt, which reverses rotation alone and tests the unsheared rectangle. The target can be null or an underlying shape where the drawn shape covers the pointer.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connectTargets.ts
- size: function
- cause: hit test omits affine transform
- confidence: sure

## A per-edge midpoint placement loses the diagram's label offset
- where: packages/diagram/src/fromData.ts:68 (labelRoomOf)
- scenario: Under layered layout set the diagram's labelPlacement to { at: 'mid', offset: 24 } and an edge's labelPlacement to { at: 'mid' }. DataEdge documents the diagram's offset as the fallback on this path. The room request has no offset, and dataEdges.placementOf makes the same whole-object choice, so the label is centered on the wire instead of clearing it by 24 units.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataEdges.ts
- size: function
- cause: whole-object fallback for a field-level override
- confidence: sure

## Rebuilding a routed data diagram drops the wire positions used to seed layout
- where: packages/diagram/src/fromData.ts:76 (graphEdgeOf)
- scenario: Persist a layout-produced route from DiagramView's onMove as DataEdge.routed and run layered layout on that data again. The data graph leaves GraphEdge.waypoints unset, so the existing rank crossings cannot seed the order in layered/expand.ts. Run layout on the same loaded specs instead and buildGraph supplies the route, allowing the layout to start from the crossings already chosen.
- evidence: read
- severity: medium
- size: line
- cause: existing waypoints omitted from data graph
- confidence: sure

## A grouped label projects its world anchor against a parent-local route
- where: packages/diagram/src/label.ts:43 (labelDerivePose)
- scenario: Use the grouped edge label setup in moveLabelAction.test.ts with a translated group and give the label a documented world near point along a horizontal route. Core rebases the dependency path into the group's frame. With the group shifted 50 units right, the unchanged world near.x is compared to the route coordinates shifted 50 units left, putting the label 50 units too far right along the wire or clamping it to the end.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelPlace.ts, packages/diagram/src/routeWrites.ts
- size: design
- cause: mixed coordinate frames for the anchor and route
- confidence: sure

## Label hit targets stay at the document position when a parent scrolls
- where: packages/diagram/src/labelDragLayer.ts:104 (shownLabels)
- scenario: Put a connected pair of nodes, their edge and its label in a scrollable group and scroll its content while the label remains visible. The canvas composes the shown pose with the scroll offset, while shownLabels uses labelPlaceOf's document pose and document world frame. Pressing the moved label can miss, and pressing where the document box was can grab it. The same box lookup is used for double-click editing.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelPlace.ts, packages/diagram/src/moveLabelAction.ts
- size: design
- cause: document geometry used for pointer hits
- confidence: sure

## Reset label can restore the diagram-wide placement instead of the one the edge had
- where: packages/diagram/src/labelCommands.ts:23 (draggedLabels)
- scenario: Set a diagram-wide labelPlacement with offset 24 and give one edge an explicit { at: 'mid', offset: 9 }. Drag that label and reset it through a controlled DiagramView. Reset emits null because the original value equals LABEL_PLACEMENT. A host following onMoveLabel's storage instructions deletes the explicit override and rebuilds with offset 24, although the label was originally at 9.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelTrait.ts, packages/diagram/src/fromData.ts, packages/diagram/src/diagramViewProps.ts
- size: design
- cause: explicit placement and inherited default conflated
- confidence: sure

## History followers miss undo and redo in an open scene journal
- where: packages/diagram/src/historySteps.ts:7 (afterHistoryStep)
- scenario: Install label placement or avoid routing, open a journal with scene.history.beginJournal, make an edit and call scene.undo or scene.redo. The scene routes the step to the journal's separate inner history and notifies scene subscribers, but scene.history.observe listens to the main engine only. The helper never calls settled, leaving the pass's remembered geometry or route state at the pre-step scene.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts
- size: design
- cause: observing only the parent history
- confidence: sure

## The drop outline for a turned container follows its bounding box
- where: packages/diagram/src/itemDropTarget.ts:95 (outlineOf)
- scenario: Place a rotated rectangular container in the scene and carry an item over its body. The target can be correct, but outlineOf specifically skips the shape silhouette for containers and draws the axis-aligned worldRectOf box, so the preview traces empty space around the rotated container instead of its borders.
- evidence: read
- severity: low
- size: function
- cause: axis-aligned fallback used for transformed regions
- confidence: sure

## A split connector draws its destination label on the source page
- where: packages/diagram/src/label.ts:43 (labelDerivePose)
- scenario: Build a data edge between two pages with endLabels.to set. The derived path contains the source stub followed by the destination stub. labelDerivePose forwards the whole path to labelCenter, which always uses subpath zero, so the destination label sits at the tip of the source stub instead of beside the destination node.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labels/station.ts, packages/diagram/src/labelPlace.ts, packages/diagram/src/labels/install.ts
- size: design
- cause: first-stub rule applied to destination labels
- confidence: sure

## Dragging an end label in DiagramView edits the middle label
- where: packages/diagram/src/labelDragLayer.ts:168 (draggableAt)
- scenario: Render an edge with a middle label and an end label in DiagramView, enable onMoveLabel and store its report as documented. The hit layer offers the end label and the gesture previews moving it. DiagramView drops the label id when it reports the commit, so the host updates the middle label's labelPlacement and the end label snaps back. DataEdge currently has no field to store either end's placement.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramEditing.ts, packages/diagram/src/diagramViewProps.ts, packages/diagram/src/dataTypes.ts, packages/diagram/src/dataEdges.ts
- size: design
- cause: end labels are draggable through a middle-label-only data contract
- confidence: sure

## A lane header reports its pool as the item drop target
- where: packages/diagram/src/itemDropTarget.ts:78 (itemDropTargetAt)
- scenario: Carry an item over the header of a lane in a pool. A lane is excluded from bodyAt, and diagramDropParentAt excludes the lane header from the admissible body. The fallback to container therefore cannot recover the lane there, and bodyAt can report the pool instead. The target is supposed to include the header of the region under the pointer, even when the item cannot become its member.
- evidence: read
- severity: medium
- size: function
- cause: geometric target inferred from the admissible parent
- confidence: sure

## Live layout reserves the unturned dimensions of a rotated edge label
- where: packages/diagram/src/graph.ts:212 (buildGraph)
- scenario: Give a wide, short midpoint label a quarter-turn and run layered layout on its scene. sceneParticipants supplies the world pose with the turn, but frame.box reads the pre-rotation box. The layout reserves the short dimension where the tall rotated label needs clearance, which can put nearby nodes or wires through the label.
- evidence: read
- severity: low
- size: function
- cause: room measured before the pose transform
- confidence: sure

## A turned label can overlap its wire despite a positive clearance
- where: packages/diagram/src/label.ts:42 (labelDerivePose)
- scenario: Put a 100-by-12 label with a 90-degree pose rotation and offset 9 on a horizontal edge. The derivation adds half of 12 to the offset, moving the center 15 units away. The drawn label reaches 50 units from its center toward the edge and crosses it. The placement contract measures the offset from the label's near side.
- evidence: read
- severity: low
- fix: packages/diagram/src/labels/station.ts, packages/diagram/src/labelPlace.ts, packages/diagram/src/moveLabelAction.ts
- size: design
- cause: normal extent computed for an unturned label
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
packages/diagram/src/labelPlace.ts
packages/diagram/src/labelTrait.ts

<!-- done: 15 findings, files read: 17 -->
