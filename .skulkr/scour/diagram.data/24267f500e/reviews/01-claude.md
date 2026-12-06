# Findings: diagram.part1_4

## Deleting a selected off-page tag reports the tag's id to `onDelete` as a data node
- where: packages/diagram/src/diagramEditing.ts:64 (removedData)
- scenario: a `DiagramData` with `pages` and an edge whose ends sit on different pages gets two off-page tag specs (`offPageTagSpec`, `data.diagram = { offPageTag }`, no `pickable: false`, so pickable). In a `DiagramView` given `onDelete`, click a tag and press Delete. `removedData` tests `diagramEdgeOf` (null), `diagramContainerOf` (null), then `dataKeyReader(node) !== null` — `ownTraitOf` excludes `from/to`, `label`, `anchor`, `mark`, `seq`, lanes, but not `offPageTag`, so the tag's trait is returned and the tag id goes into `nodes`. `onDelete` hears `{ nodes: ['<offPageTagId>'], edges: [] }`, an id that is no node of the host's data; a host that filters its nodes by it removes nothing, one that treats unknown ids as an error fails. Should report nothing (or the tag's connector, if a tag delete is meant to delete it).
- evidence: read
- severity: medium
- fix: packages/diagram/src/trait.ts (exclude `offPageTag` in `ownTraitOf`), or packages/diagram/src/diagramEditing.ts
- size: line
- cause: off-page tag trait not excluded from dataKeyReader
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

<!-- done: 1 findings, files read: 11 -->
