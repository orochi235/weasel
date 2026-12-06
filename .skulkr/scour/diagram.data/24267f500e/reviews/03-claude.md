## A network, BPMN or org-chart diagram reopens as a flowchart
- where: packages/diagram/src/diagramTypes/catalog.ts:43 (NETWORK_TYPE, BPMN_TYPE, ORG_CHART_TYPE); packages/diagram/src/diagramTypes/doc.ts:46 (diagramNotationOf), :50 (diagramTypeOfNotation)
- scenario: a scene of type `network` (or `bpmn`, `orgChart`) is saved with `documentFromScene`. Those types declare no `notations`, so `diagramNotationOf` writes the graph page in `FLOWCHART_NOTATION` (left unset on the page). On reopening, `documentSpecs` → `typeOfGraphs` → `diagramTypeOfNotation(undefined)` reads the page as `FLOWCHART_TYPE`, and the scene is typed `flowchart`. The palette shows flowchart's groups instead of the network group, and new connectors take flowchart's stroke rather than network's straight, unmarked link. The writer and the reader give two different answers for which type a page belongs to. Expected: every type round-trips, either because it has a notation of its own or because the type is carried beside the pages. The user's added or removed stencil groups are also reset to the type's defaults on reopen (`diagramTypeDocValue(type.id)` in diagram-formats' toScene.ts:91).
- evidence: read (traced through packages/diagram-formats/src/fromScene.ts:159 and toScene.ts:85-91,136-139)
- severity: medium
- fix: packages/diagram/src/diagramTypes/catalog.ts, packages/diagram/src/diagramTypes/doc.ts, packages/diagram-formats/src/toScene.ts
- size: design
- cause: types without notation collapse onto flowchart's
- confidence: sure

## Under `layered`, an avoid-routed edge's label is placed and boxed from waypoints the edge never draws
- where: packages/diagram/src/dataEdges.ts:36 (placementOf), :44 (wireLabels), :85 (edgeSpecs)
- scenario: an edge with a label and `router: 'avoid'` (or with `DiagramSceneOptions.router: 'avoid'`) under the default layered layout. `edgeSpecs` drops the layout's waypoints for avoid (`waypoints = router === 'avoid' ? e.waypoints : planned.waypoints`). But `placementOf` still pins the label `{ near: route.labelAt }`, which is the label room layout left beside those dropped waypoints. `wireLabels` also hands the cluster box a label rect centered on the dropped polyline, so a cluster grows to hold a label at a place where none is drawn, while the drawn label (projected onto the avoid route) can sit outside the cluster. Expected: an avoid edge asks for no label room and takes its plain placement, like an edge with waypoints of its own (`labelRoomOf` in fromData.ts returns null only for `e.waypoints`, never for the avoid router).
- evidence: read
- severity: low
- fix: packages/diagram/src/dataEdges.ts, packages/diagram/src/fromData.ts
- size: function
- cause: avoid exclusion applied to waypoints but not to labelAt
- confidence: likely

## Deleting a selected plain group reports nothing to `onDelete`
- where: packages/diagram/src/diagramEditing.ts:58 (removedData)
- scenario: the selection holds a `group` node whose children are data nodes. `removedData` handles edges, regions and data-keyed nodes but skips a group (`membersIn` walks groups only beneath a region). Delete therefore reports `{ nodes: [], edges: [] }`, which `createReportDeleteAction` suppresses, so the key press does nothing. Expected: the group's data members and their edges are reported, as they are when the group sits inside a container.
- evidence: read
- severity: low
- size: line
- cause: group branch only in membersIn, not in the top-level loop
- confidence: likely

## With only `onEditContainer` given, resizing a plain node is swallowed
- where: packages/diagram/src/diagramEditing.ts:239 (useDiagramEditing actions), :118 (createReportResizeAction)
- scenario: a `DiagramView` gets `onEditContainer` but no `onResize`. The report-resize action replaces core's resize for every node. A resized plain shape goes to `report?.(resizes)`, which calls the absent `onResize`, so the resize is discarded and the shape snaps back. With neither callback, the same drag resizes the node through core's action. The reverse holds too: with only `onResize`, a container's resize is dropped. Expected: the kind with no callback keeps its default behavior, or its handles are not offered.
- evidence: read
- severity: low
- size: function
- cause: one action installed for two independent callbacks
- confidence: likely

## Files read
packages/diagram/src/dataEdges.ts
packages/diagram/src/dataPages.ts
packages/diagram/src/dataStyles.ts
packages/diagram/src/dataTypes.ts
packages/diagram/src/diagramEditing.ts
packages/diagram/src/diagramFit.ts
packages/diagram/src/diagramTools.ts
packages/diagram/src/diagramTypes/catalog.ts
packages/diagram/src/diagramTypes/doc.ts
packages/diagram/src/diagramTypes/edge.ts
packages/diagram/src/diagramTypes/index.ts

<!-- done: 4 findings, files read: 11 -->
