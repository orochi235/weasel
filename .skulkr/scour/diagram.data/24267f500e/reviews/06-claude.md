## Network, BPMN and org-chart diagrams round-trip through a document as flowcharts
- where: packages/diagram/src/diagramTypes/doc.ts:46 (diagramNotationOf), packages/diagram/src/diagramTypes/doc.ts:50 (diagramTypeOfNotation)
- scenario: `setDiagramType(scene, 'network')` (or `'bpmn'`, `'orgChart'`), then export with `documentFromScene` and open it again. `NETWORK_TYPE`, `BPMN_TYPE` and `ORG_CHART_TYPE` declare no `notations`, so `diagramNotationOf` writes the graph page as `FLOWCHART_NOTATION` (diagram-formats `fromScene.ts:159`). On reading, `diagramTypeOfNotation('flowchart')` returns `FLOWCHART_TYPE` (diagram-formats `toScene.ts:137`). The reopened scene is a flowchart: its stencil groups are flowchart + containers, and new connectors lose the straight/orthogonal router, the `markerEnd: null`, and the org chart's tree layout. It should reopen as the type it was saved as.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramTypes/catalog.ts, packages/diagram/src/diagramTypes/doc.ts
- size: design
- cause: these types claim no notation, so every type without one collapses to flowchart
- confidence: likely

## The fit bounds leave out edge labels, end labels and port labels, so a fit can clip them
- where: packages/diagram/src/diagramFit.ts:31 (diagramBounds)
- scenario: a node at the diagram's top or left edge has `portLabels` on that side (drawn outside the box), or a top-row edge carries an `endLabels`/`label` that sits past the boxes. `diagramBounds` unions only body/region/cluster boxes and route points, so `fitDiagram` and `diagramViewBounds` frame a rect that excludes the text. With the default 16px padding the label falls partly outside the opening view, and with `bounded` the view cannot be panned to reach it. Every drawn label should be inside the fit.
- evidence: read
- severity: low
- size: function
- cause: label and mark specs not included in the union
- confidence: likely

## The opening fit ignores a change of `fit.bounds`
- where: packages/diagram/src/diagramFit.ts:122 (useDiagramFit, defaultView memo)
- scenario: `DiagramView` passes `fit.bounds = viewBounds` when `bounded`. The `defaultView` memo deps list `minScale`, `maxScale`, `anchor`, `padding` and `extra`, but not `fit.bounds`. If `bounded` flips to true after mount, or `viewBounds` changes while every listed dep stays the same, `defaultView` keeps the unclamped view from before. The canvas then clamps that view itself, so it no longer equals `fitted.current`, and `sameView` treats every later refit as a view the user moved. It should recompute, or clamp, when `fit.bounds` changes.
- evidence: read
- severity: low
- size: line
- cause: memo dependency list missing `fit.bounds`
- confidence: likely

## A custom type catalog without `flowchart` gets a document type it cannot resolve
- where: packages/diagram/src/diagramTypes/doc.ts:25 (diagramTypeDocValue), packages/diagram/src/diagramTypes/doc.ts:35 (diagramTypeDocOf)
- scenario: `addStencilGroup(scene, 'x', { types: myTypes })` on a scene with no type, where `myTypes` has no `flowchart` key. `diagramTypeDocOf` falls back to the shipped `FLOWCHART_TYPE` and writes `{ type: 'flowchart', … }` into the doc. That id is not in `myTypes`, so every later read through `myTypes` ignores the stored `groups` and resets to flowchart's groups, and the group just added is lost. The fallback should be a type the catalog actually holds.
- evidence: read
- severity: low
- size: function
- cause: fallback hardwired to the shipped flowchart, not the given catalog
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
