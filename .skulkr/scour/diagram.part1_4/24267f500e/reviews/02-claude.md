## Network, BPMN and org-chart diagrams reopen as flowcharts: their types claim no notation, so the notation written for them maps back to flowchart
- where: packages/diagram/src/diagramTypes/doc.ts:46 (diagramNotationOf), packages/diagram/src/diagramTypes/doc.ts:50 (diagramTypeOfNotation)
- scenario: `setDiagramType(scene, 'network')` (or `'bpmn'`, `'orgChart'`), then save with diagram-formats' `documentFromScene` and open it again. `NETWORK_TYPE`, `BPMN_TYPE` and `ORG_CHART_TYPE` have no `notations`, so `diagramNotationOf` returns `FLOWCHART_NOTATION` for the graph page (fromScene.ts:159). On open, toScene's `typeOfGraphs` calls `diagramTypeOfNotation('flowchart')`, which finds `FLOWCHART_TYPE`, so the reopened scene's type is flowchart with flowchart's groups. The network stencil group, the straight unmarked connector default, the BPMN orthogonal default and the org chart's tree layout are all lost. Writing and then reading should give back the same type.
- evidence: read (catalog.ts type definitions, doc.ts, diagram-formats/src/fromScene.ts:159, toScene.ts:136-138)
- severity: medium
- fix: packages/diagram/src/diagramTypes/catalog.ts, packages/diagram/src/diagramTypes/doc.ts, packages/diagram-formats/src/fromScene.ts
- size: function
- cause: a type with no notation shares flowchart's notation; the reverse lookup can't tell them apart
- confidence: likely

## A resize view given only one of `onResize` / `onEditContainer` shows resize handles for the other kind of box, then drops the edit when the drag ends
- where: packages/diagram/src/diagramEditing.ts:111 (createReportResizeAction), packages/diagram/src/diagramEditing.ts:239 (useDiagramEditing actions)
- scenario: a `DiagramView` given `onResize` but not `onEditContainer`. Core's `resize` action is installed for every selected box. Resizing a container sends its box edit to `onEditContainer?.()`, which is undefined, so the edit is discarded and the box snaps back after a full drag. Giving only `onEditContainer` does the same to plain nodes through `onResize?.()`. The resize should be offered only for boxes that have a callback, or else reported somewhere.
- evidence: read
- severity: low
- size: function
- cause: one resize action for both callbacks, each half reported with optional chaining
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
