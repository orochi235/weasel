## A resize is offered on every shape but silently discarded for the kind whose callback the host did not pass
- where: packages/diagram/src/diagramEditing.ts:118 (createReportResizeAction), packages/diagram/src/diagramEditing.ts:247 (useDiagramEditing actions)
- scenario: `DiagramView` turns on `presets.resize` for every node when either `onResize` or `onEditContainer` is given (DiagramView.tsx:150). With only `onEditContainer`, dragging a plain node's resize handle previews the new size, and on release `resizeReports` puts it in `resizes`, `report.current.onResize` is undefined, and the commit (which replaces the write) drops it: the node snaps back with no report. Symmetrically, with only `onResize`, resizing a container or pool goes to `onEditContainer?.()`, which is undefined, and is lost. The handle should not be offered for a kind nothing will commit (or the edit should reach the callback that exists).
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramEditing.ts, packages/diagram/src/DiagramView.tsx
- size: function
- cause: resize preset gated on either callback, commit routes per kind to one that may be absent
- confidence: likely

## An `avoid` edge's label is stationed at the layered plan's label point, on a route the edge does not take
- where: packages/diagram/src/dataEdges.ts:84 (edgeSpecs), packages/diagram/src/dataEdges.ts:36 (placementOf), packages/diagram/src/dataEdges.ts:43 (wireLabels)
- scenario: under `layout: 'layered'` with `router: 'avoid'`, an edge spanning ranks gets a plan route with `waypoints` and `labelAt`. `edgeSpecs` drops the plan's waypoints for an avoid connector ("its bends are routed, never stops") but `placementOf` still pins the label `{ near: route.labelAt }`, and `wireLabels` reserves a cluster's room for the label at that point on the plan's polyline. The avoid router draws a different path, so the label snaps to whatever point of it lies nearest the plan's dummy-node position, and the cluster box is grown around a label position that is not where it is drawn.
- evidence: read
- severity: low
- fix: packages/diagram/src/dataEdges.ts
- size: line
- cause: waypoints dropped for avoid but labelAt kept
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

<!-- done: 2 findings, files read: 11 -->
