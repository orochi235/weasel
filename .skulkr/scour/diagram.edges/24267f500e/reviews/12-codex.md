## A custom catalog's default notation cannot resolve back to its type
- where: packages/diagram/src/diagramTypes/doc.ts:57 (diagramTypeOfNotation)
- scenario: A host supplies a catalog with one custom type and omits its optional notations. diagramNotationOf emits flowchart as documented, but diagramTypeOfNotation with the same catalog returns null for both flowchart and an omitted notation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the writer defaults missing notations to flowchart while the reader defaults them to an empty list
- confidence: sure

## DiagramView accepts connector router names it cannot report
- where: packages/diagram/src/diagramViewProps.ts:223 (DiagramViewProps.portOptions)
- scenario: Supply portOptions.router as a string read from host settings, for example a stale key named rounded. This typechecks. The preview falls back to a straight route for the unknown key and onConnect silently drops it. Feeding the reported edge back through diagramScene produces a Bézier instead. The view option should accept the same router names as the DataEdge it reports.
- evidence: read
- severity: low
- fix:
- size: design
- cause: view inherits the unrestricted low-level router key
- confidence: sure

## An offset end label can be double-clicked only when another hit supplies a target
- where: packages/diagram/src/edgeLabel.ts:176 (editEdgeLabelBinding)
- scenario: Mount DiagramView with onEditLabel and no onMoveLabel, and double-click the outer part of a long end label where its box extends into empty canvas beyond the edge's pick tolerance. The label node is unpickable and the body-only binding never runs, so edgeUnder cannot perform its label-box lookup. The callback should identify the end label at that point.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramEditing.ts
- size: function
- cause: label lookup is gated by a body hit while the label itself is unpickable
- confidence: sure

## Sibling reorders can move obstacles without refreshing diagram routes
- where: packages/diagram/src/editSummary.ts:4 (changedDiagramIds)
- scenario: Reorder children of a layout-managed group so an obstacle moves onto an existing avoid connector. The reorder can leave all stored poses untouched because the layout supplies the new positions. The summary puts the moved child in reordered, which this helper omits, so the avoid edit pass skips the edit and keeps the previous bends.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reordered ids omitted from the edit summary projection
- confidence: sure

## Force layout leaves no room for a cluster's minimum width
- where: packages/diagram/src/forceClusters.ts:96 (boxOf)
- scenario: Run force layout on a cluster with a long title and one narrow member, beside an unrelated node. The diagram builds a minWidth for that title and the rendered cluster grows evenly to it. Force separation measures only the member and inset, allowing the unrelated node to settle inside the extra rendered width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separation box drops GraphCluster.minWidth
- confidence: sure

## Files read
packages/diagram/src/diagramTypes/doc.ts
packages/diagram/src/diagramTypes/edge.ts
packages/diagram/src/diagramTypes/index.ts
packages/diagram/src/diagramTypes/types.ts
packages/diagram/src/diagramViewProps.ts
packages/diagram/src/edge.ts
packages/diagram/src/edgeEndLayer.ts
packages/diagram/src/edgeId.ts
packages/diagram/src/edgeLabel.ts
packages/diagram/src/edgeStroke.ts
packages/diagram/src/edgeTrait.ts
packages/diagram/src/editSummary.ts
packages/diagram/src/effect-audio.entry.ts
packages/diagram/src/effect.entry.ts
packages/diagram/src/entryMemo.ts
packages/diagram/src/faceCapCenter.ts
packages/diagram/src/faceMeasure.ts
packages/diagram/src/faceRemeasure.ts
packages/diagram/src/firstSight.ts
packages/diagram/src/fitContainers.ts
packages/diagram/src/footprint.ts
packages/diagram/src/force.bench.ts
packages/diagram/src/force.ts
packages/diagram/src/force3.ts
packages/diagram/src/forceClusters.ts
packages/diagram/src/forceTerms.ts
<!-- done: 5 findings, files read: 26 -->
