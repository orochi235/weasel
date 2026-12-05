## Network, BPMN and org-chart diagrams export as flowchart notation and reimport as flowchart type
- where: packages/diagram/src/diagramTypes/catalog.ts:42 (NETWORK_TYPE, BPMN_TYPE, ORG_CHART_TYPE: no `notations`)
- scenario: a scene of type `network` (or `bpmn`, `orgChart`) goes through `documentFromScene`. `diagramNotationOf` falls back to `FLOWCHART_NOTATION` because the type has no `notations` (doc.ts:46). On the way back, `documentSpecs` → `typeOfGraphs` → `diagramTypeOfNotation('flowchart')` returns `FLOWCHART_TYPE` (doc.ts:50), so the document reopens with `diagram:type` = flowchart: the network/BPMN/org stencil groups disappear from the palette, and so do the type's connector defaults (straight/no marker, orthogonal, tree layout). The type should survive the round trip, or the document should carry no type instead of the wrong one.
- evidence: read (catalog.ts, doc.ts, packages/diagram-formats/src/toScene.ts:85-138, fromScene.ts:159)
- severity: medium
- fix: packages/diagram/src/diagramTypes/catalog.ts, packages/diagram/src/diagramTypes/doc.ts (or a type key that isn't derived from notation in diagram-formats)
- size: function
- cause: type recovered from a notation that several types share
- confidence: likely

## A label's own non-mid placement is overridden by layout's label room
- where: packages/diagram/src/dataEdges.ts:36 (placementOf)
- scenario: under `layered`, an edge with `labelPlacement: { at: 'start' }` (or `'end'`, or a fraction) and layout-planned waypoints gets `route.labelAt` from `authoredOver` (route.ts:163), and `placementOf` replaces its `at` with `{ near: route.labelAt }` regardless. The label lands at mid-route beside the wire instead of at the start. `DataEdge.labelPlacement`'s doc says layout's room applies only when the placement is "Unset or at 'mid'"; otherwise it should sit at the placement. `wireLabels` reserves cluster room by the same wrong placement.
- evidence: read (dataEdges.ts:34-39, dataTypes.ts:70-74, route.ts:150-171)
- severity: medium
- size: line
- cause: missing check on the edge's own `at` before overriding
- confidence: sure

## Off-page splits box a nested cluster/fitted region by its local pose instead of its world pose
- where: packages/diagram/src/dataPages.ts:53 (scenePageSplits)
- scenario: a fitted container (laid out as a cluster) nested inside a boxed container gets a cluster spec with a `parent` (dataContainers.ts:202, dataClusters.ts:65). Spec poses are stored in the container's frame (`DiagramSceneOptions.composition`), and `diagramFit` composes them with `worldPosesOf` for that reason. `scenePageSplits` reads `s.pose` raw, so an edge ending on the nested region is assigned to the page under its parent-relative box, typically the first page near the origin. That edge gets split (or left whole) on the wrong pages. It should resolve world poses as `diagramBounds` does.
- evidence: read (dataPages.ts:53, diagramFit.ts:33-35, dataContainers.ts:202)
- severity: low
- size: line
- cause: stored pose used as world pose
- confidence: likely

## The opening fit ignores a change in `fit.bounds`, so a later bounded clamp makes the view look user-moved
- where: packages/diagram/src/diagramFit.ts:131-136 (useDiagramFit, defaultView memo)
- scenario: `fitDiagram` clamps with `fit.bounds` (DiagramView passes `viewBounds`), but the memo's deps list `minScale/maxScale/anchor/padding` and omit `fit.bounds`. If `bounded` turns on after mount, or `viewBounds` first resolves after the size measures, `defaultView` stays the unclamped fit. The canvas then clamps it to `viewBounds`, so `canvas.getView()` no longer equals `fitted.current`. The effect at :145 then reads every later fit as a user pan and drops it (settle and refit never apply).
- evidence: read (diagramFit.ts:131-150, DiagramView.tsx:125)
- severity: low
- size: line
- cause: memo dependency list misses `fit.bounds`
- confidence: likely

## Resizing a container with only `onResize` (or a node with only `onEditContainer`) drops the commit
- where: packages/diagram/src/diagramEditing.ts:239-241 (useDiagramEditing actions) / :114-125 (createReportResizeAction)
- scenario: the resize action is installed when either `onResize` or `onEditContainer` is given, and the gesture runs on every selected box. With only `onResize`, dragging a container's handle previews a resize, then routes the box to `onEditContainer?.()`, which is undefined, so nothing is reported and the box snaps back. The mirror case is a node resized when only `onEditContainer` is given. The gesture should stay off for operands whose callback is missing, or report them through the callback that exists.
- evidence: read
- severity: low
- size: function
- cause: action installed for the union of callbacks; commit routes per kind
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

<!-- done: 5 findings, files read: 11 -->
