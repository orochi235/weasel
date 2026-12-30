## A reused explicit edge ID silently drops a distinct route
- where: packages/diagram/src/fromData.ts:197 (mainSpecs)
- scenario: Two edges with ID `link` connect the same nodes and carry the same text, but one has a waypoint above the nodes and the other has one below. The duplicate check discards the second because its generated identity ignores waypoints. The routes draw differently, so the repeated scene ID should be rejected as a conflict.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: Generated identity used as drawing equivalence
- confidence: sure

## A layout plan erases persisted route hints even when it supplies no route
- where: packages/diagram/src/fromData.ts:226 (mainSpecs)
- scenario: Load a data edge with `routed` bends and `routedPorts` using a custom plan that moves nodes but leaves this edge out of its route and port maps. `authoredOver` still returns an entry for the edge, so `edgeSpecs` skips the fallback to both persisted hints and the connector changes shape. A plan with no answer for the edge should preserve its existing route hints.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataEdges.ts, packages/diagram/src/route.ts
- size: function
- cause: Empty plan entry masks persisted route hints
- confidence: sure

## Per-edge middle labels lose the diagram's configured offset
- where: packages/diagram/src/fromData.ts:68 (labelRoomOf)
- scenario: Set the scene's label placement to `{ at: 'mid', offset: 20 }` and an edge's placement to `{ at: 'mid' }`. The documented fallback is 20, but the graph omits the offset and the rendered label also defaults to zero, centered on the wire.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataEdges.ts
- size: function
- cause: Whole-placement fallback skips an unspecified offset
- confidence: sure

## Closing one diagram blanks another diagram's held-over image
- where: packages/diagram/src/imageRelease.ts:86 (useReleasedImages)
- scenario: Two views display URL A. One replaces it with slow-loading B. The other unmounts or drops A, releasing A from the shared cache. The first view may still list A as needed, but the painter's stand-in read only looks up the decoded bitmap and never reloads it, so the picture disappears while B loads.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: Per-view eviction of a shared source with live stand-in users
- confidence: sure

## A drop on a lane header reports the pool or bare canvas
- where: packages/diagram/src/itemDropTarget.ts:78 (itemDropTargetAt)
- scenario: Drop a palette item over a lane's header in a pool. The lane is omitted from the participant body hit and its header deliberately rejects insertion into the lane, so the code uses the pool or null as the target. The target should name the lane under the pointer even when the holder is null.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: Lane hit inferred from its eligibility as a holder
- confidence: sure

## A rotated drop target gets an axis-aligned preview outline
- where: packages/diagram/src/itemDropTarget.ts:94 (outlineOf)
- scenario: Use a custom landing rule that names a rotated container. The preview traces the corners of its world AABB, leaving a visible gap between the highlight and every sloped edge. It should trace the container's transformed box.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: Drawn AABB used as a silhouette
- confidence: sure

## A scrolled label's drag hit stays at its unscrolled position
- where: packages/diagram/src/labelPlace.ts:60 (labelPlaceOf)
- scenario: Put an edge label and its edge inside a scrollable container and scroll the contents. The canvas moves the label with the content, but the drag layer uses the document world box without scroll. The box it searches and the frame it uses for the pointer still belong to the old position.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelDragLayer.ts, packages/diagram/src/moveLabelAction.ts
- size: function
- cause: Document frames used for view hit-testing and pointer conversion
- confidence: sure

## A world-space near point is interpreted in the label's parent frame
- where: packages/diagram/src/label.ts:43 (labelDerivePose)
- scenario: Set a label's documented world-space `at.near` to (550, 30) for a horizontal connector spanning world x=500 to 600. Parent the label under a container translated 500 units along x. The dependency path arrives rebased to x=0 to 100, but the near point is still 550, so the label stands at the end instead of the middle.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelTrait.ts, packages/diagram/src/labelPlace.ts
- size: design
- cause: Absolute station and dependency route use different frames
- confidence: sure

## Destination end labels on cross-page connectors stay on the source page
- where: packages/diagram/src/label.ts:43 (labelDerivePose)
- scenario: Draw a cross-page edge with a destination multiplicity in `endLabels.to`. Its `at: 'end'` is evaluated on the first path subpath, so it labels the source stub tip instead of the stub meeting the destination node.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labels/station.ts, packages/diagram/src/labelPlace.ts, packages/diagram/src/labels/install.ts
- size: design
- cause: First-stub stationing also applied to destination labels
- confidence: sure

## Controlled label dragging offers end labels that data cannot reposition
- where: packages/diagram/src/labelDragLayer.ts:101 (shownLabels)
- scenario: Give a `DiagramView` edge a main label and an end label, then drag the end label and follow the documented `onMoveLabel` recipe. Saving the reported placement to the edge's `labelPlacement` moves the main label and returns the dragged end label to its fixed end position.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramViewProps.ts, packages/diagram/src/dataTypes.ts, packages/diagram/src/dataEdges.ts
- size: design
- cause: Scene affordance exposes more labels than the controlled data model can place
- confidence: sure

## Reset can replace an explicit label placement with a different scene default
- where: packages/diagram/src/labelCommands.ts:23 (draggedLabels)
- scenario: Set the diagram-wide placement to `{ at: 'start' }` and explicitly give one edge `{ at: 'mid', offset: 9 }`. Drag that label and reset it. The command reports null because the saved origin matches the library constant, so a controlled host following the documented recipe deletes the explicit placement and the label moves to the start.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramViewProps.ts
- size: function
- cause: Structural equality with the library default loses explicit placement
- confidence: sure

## Inserting a row can show a different slot's old image
- where: packages/diagram/src/fromData.ts:123 (nodeSpecs)
- scenario: Render two consecutive image slots without explicit row IDs and wait for both images to load. Insert a text row above them. The first image slot inherits the second slot's old generated scene ID, and the image transition hook pairs it with the second slot's picture. If the first source needs to load again while the stand-in is still decoded, the wrong picture is painted.
- evidence: read
- severity: low
- fix: packages/diagram/src/imageRelease.ts
- size: design
- cause: Rendered child index used as image transition identity
- confidence: likely

## A live cross-page connector reserves label room beside an invisible route
- where: packages/diagram/src/graph.ts:204 (buildGraph)
- scenario: Run layered layout on a scene whose connector already has an off-page split and a midpoint label. The graph grants the label room along the ranked connection even though the renderer draws only endpoint stubs and the label uses the first stub. A long label can expand an intermediate rank for space it never occupies.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routeWrites.ts
- size: function
- cause: Layout room eligibility overlooks off-page routing
- confidence: sure

## Layout reserves the unturned dimensions of turned labels
- where: packages/diagram/src/graph.ts:212 (buildGraph)
- scenario: Rotate a long midpoint label 90 degrees and lay out a left-to-right diagram. The graph supplies the label's short unrotated height as its cross-axis size. Layered layout can place another item inside the tall painted label's footprint.
- evidence: read
- severity: medium
- fix: packages/diagram/src/label.ts
- size: function
- cause: Label room measured before pose rotation
- confidence: sure

## Journal undo, redo, and cancel leave diagram pass snapshots stale
- where: packages/diagram/src/historySteps.ts:7 (afterHistoryStep)
- scenario: With label placement installed, move an obstacle in an open scene journal and undo that move inside the journal, or cancel the journal. The journal's observer receives the rewind and the scene notifies, but the outer history observer never sets `stepped`. The label pass keeps its snapshot from before the rewind, so a subsequent edit returning the obstacle to the recorded position can miss the placement update.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labels/install.ts, packages/diagram/src/avoid/install.ts, packages/core/src/core/scene/sceneJournals.ts
- size: design
- cause: Only root history events arm the refresh
- confidence: sure

## Persisted layout bends fail to seed a new data layout
- where: packages/diagram/src/fromData.ts:76 (graphEdgeOf)
- scenario: Save a layered route with two bends around a rank into `DataEdge.routed`, then rebuild the diagram and lay it out again. The rebuilt graph drops the bends, so the layered placeholder seeds from the straight interpolation between the ends and can change sides of an intervening node. A live layout of the same connector sees the saved waypoints and seeds from them.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: Data graph omits stored layout waypoints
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

<!-- done: 16 findings, files read: 17 -->
