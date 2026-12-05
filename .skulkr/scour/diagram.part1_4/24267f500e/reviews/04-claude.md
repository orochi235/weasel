# Findings: diagram.part1_4

## Layout's label room overrides an edge label placed at 'start', 'end' or a fraction
- where: packages/diagram/src/dataEdges.ts:37 (placementOf)
- scenario: `diagramScene({ nodes: [a, b, c], edges: [{from:'a',to:'c',label:'x',labelPlacement:{at:'start'}}, a→b, b→c] }, { layout: 'layered' })`. The a→c edge spans two ranks, so `authoredOver` (route.ts:163) gives it `labelAt`. Then `placementOf` swaps `at` for `{ near: route.labelAt }` whatever the placement said, and the label is drawn mid-route instead of at the start. `DataEdge.labelPlacement`'s doc says layout's room is used only when the placement is "unset or at 'mid'", "otherwise at the placement". The same thing happens to `DiagramSceneOptions.labelPlacement` with a non-mid `at`. `wireLabels` reserves the cluster room at the wrong spot for the same reason.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataEdges.ts
- size: line
- cause: labelAt applied without checking the placement's `at`
- confidence: sure

## Network, BPMN and org chart documents reopen as flowcharts
- where: packages/diagram/src/diagramTypes/doc.ts:46 (diagramNotationOf), packages/diagram/src/diagramTypes/catalog.ts:39 (NETWORK_TYPE, BPMN_TYPE, ORG_CHART_TYPE)
- scenario: `setDiagramType(scene, 'network')`, draw, then save with `documentFromScene`. The network type has no `notations`, so `diagramNotationOf` writes `FLOWCHART_NOTATION`, and fromScene.ts:164 then omits it from the page. On reopen, `diagramTypeOfNotation(undefined)` resolves to `FLOWCHART_TYPE` (toScene.ts:137), so the doc stores type `flowchart` with the flowchart groups. The reopened chart shows the flowchart stencil palette, and new connectors take the flowchart edge look (`diagramTypeEdgeStroke`): arrowheads where network, org chart and architecture-style types set `markerEnd: null`, and BPMN's orthogonal router is lost. The same applies to BPMN and org chart. Architecture survives only because it has a notation.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramTypes/catalog.ts, packages/diagram/src/diagramTypes/doc.ts (each type needs a notation of its own, or the type must be recorded apart from the notation)
- size: function
- cause: three types share flowchart's notation, which reads back as flowchart only
- confidence: likely

## A box resize after a live layout refits to the specs' stale positions
- where: packages/diagram/src/diagramFit.ts:122 (useDiagramFit, defaultView memo)
- scenario: A `DiagramView` whose host doesn't write `onMove` back runs `layout()`. The nodes settle elsewhere, and `settle` fits them (`later`). Then the container resizes, so `size` changes, and `defaultView` is recomputed with `fitDiagram(specs, …)`. Because `later.over !== defaultView`, the target becomes the new `defaultView` and the effect applies it (the view is still on its last fit). The view now frames where the specs placed the nodes, not where they stand, and nodes the layout moved can end up out of view. The fit should come from `current()` when a live layout has moved nodes.
- evidence: read
- severity: low
- fix: packages/diagram/src/diagramFit.ts
- size: function
- cause: opening fit recomputed from props specs instead of live poses
- confidence: likely

## Fits and view bounds leave out labels drawn outside boxes
- where: packages/diagram/src/diagramFit.ts:32 (diagramBounds)
- scenario: A node at the diagram's right edge has `portLabels` (drawn outside the box, beside each port), or an edge there has `endLabels`. `diagramBounds` takes only body, region and cluster boxes plus route points, so the fit's 16px padding and `bounded`'s `viewBounds` can cut those labels off. A bounded view then can't even pan to them.
- evidence: read
- severity: low
- size: function
- cause: bounds union skips label specs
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
