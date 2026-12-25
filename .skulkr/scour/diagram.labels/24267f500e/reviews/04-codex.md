## Initial layout treats authored waypoint routes as layout-owned
- where: packages/diagram/src/fromData.ts:73 (graphEdgeOf)
- scenario: Build a layered diagram with a long edge carrying explicit waypoints. The data graph has neither those waypoints nor the authored flag, so layout allocates a placeholder chain for an invented route even though the scene draws the explicit route. Building the graph again from that scene marks the same edge authored and skips the long chain.
- evidence: read
- severity: medium
- size: function
- cause: data graph drops route ownership
- confidence: sure

## Generated edge IDs merge edges with different end labels
- where: packages/diagram/src/fromData.ts:188 (mainSpecs)
- scenario: Supply two parallel edges with the same ends and center label, one with a source label of 1 and one with a source label of *. The later edge and its distinct label are silently dropped because the duplicate check ignores end labels.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edgeId.ts
- size: function
- cause: incomplete edge identity
- confidence: sure

## Reset label moves an endpoint label to the middle
- where: packages/diagram/src/labelCommands.ts:14 (draggedLabels)
- scenario: Drag the destination multiplicity label on an edge that also has a center label, select the edge, and run Reset label. The command sends a null placement for the destination label, so the default commit installs the center-label placement instead of restoring its destination station and inset.
- evidence: read
- severity: medium
- fix: packages/diagram/src/moveLabelAction.ts
- size: function
- cause: shared reset default for distinct label roles
- confidence: sure

## Reset label is enabled for author-supplied placements that were never dragged
- where: packages/diagram/src/labelCommands.ts:18 (draggedLabels)
- scenario: Create a diagram with a center label at fraction 0.3 and dodge set to false to prevent automatic placement. Select its edge before any drag. Reset label is already enabled and overwrites the authored fraction and clears the opt-out.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelTrait.ts, packages/diagram/src/moveLabelAction.ts
- size: design
- cause: dodge opt-out doubles as drag provenance
- confidence: sure

## A rejected drop on bare canvas suppresses the host's reason
- where: packages/diagram/src/itemDrop.ts:114 (createItemDropAction)
- scenario: A palette accepts drops only into containers and returns an explanatory refusal over the bare canvas. Release is rejected, but the drag overlay returns null before reading the explanation. The same refusal over a shape shows its explanation.
- evidence: read
- severity: low
- size: function
- cause: reason rendering depends on an outline target
- confidence: sure

## Cross-region edges reserve label rows that the rendered labels never use
- where: packages/diagram/src/fromData.ts:298 (layOut)
- scenario: Give an edge from a node inside a boxed container to an outside node a wide center label. The layout graph keeps the label room when substituting the container as the endpoint, so layered layout allocates space to station it there. The route and station are then filtered out before edge specs are built. The actual label follows the route from the inner node and can leave the allocated space empty. Live layout likewise retains label room on region-remapped edges in buildGraph before routesOf removes their stations.
- evidence: read
- severity: medium
- fix: packages/diagram/src/graph.ts
- size: function
- cause: label room survives endpoint remapping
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

<!-- done: 6 findings, files read: 16 -->
