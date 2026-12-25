## HTML attributes containing a greater-than sign leak into labels
- where: packages/diagram-formats/src/drawXml/cellText.ts:35 (htmlText)
- scenario: An HTML label with a link whose title is `2 > 1`, followed by visible text `Open`, includes the tail of the title in the imported text. The tag matcher stops at the greater-than sign inside the quoted attribute.
- evidence: read
- severity: medium
- size: function
- cause: tag matching ignores attribute quotes
- confidence: sure

## Generated cell IDs can attach previously unresolved references
- where: packages/diagram-formats/src/drawXml/cells.ts:114 (referrer)
- scenario: A model has an ID-less vertex in position 3 and an edge with a stale source reference to `cell-3`. The vertex is assigned that ID and the edge attaches to it even though the original model names no such terminal.
- evidence: read
- severity: low
- size: function
- cause: unresolved references share the generated ID space
- confidence: sure

## Export reports lane stroke widths as preserved while forcing a constant
- where: packages/diagram-formats/src/drawXml/coverage.ts:58 (DRAW_COVERAGE)
- scenario: A lane specifying a custom stroke width exports with the fixed lane width and receives no loss warning because the region coverage declares stroke width kept.
- evidence: read
- severity: low
- size: design
- cause: shared coverage overlooks lane-specific rendering
- confidence: sure

## Reimport drops groups that export deliberately nests in a region
- where: packages/diagram-formats/src/drawXml/readPage.ts:100 (keptGroups)
- scenario: A cluster groups two nodes that both belong to the same container. Export nests the group in that container and writes its label. Import drops the cluster and its label. An edge attached to the exported group also disappears.
- evidence: read
- severity: medium
- size: design
- cause: opposite policies for coincident cluster and region membership
- confidence: sure

## Connector label displacement uses the wrong segment around a bend
- where: packages/diagram-formats/src/drawXml/readStyle.ts:223 (labelPlacementOf)
- scenario: An edge label just before a right-angle bend has a drag offset that moves it toward the next segment. The importer stores a near point made from only the original segment's tangent and a separate offset measured along its normal. The near point and offset are then applied independently to the imported route, so the point nearest the actual displaced label can be on a different segment from the one selected.
- evidence: read
- severity: medium
- size: function
- cause: displacement decomposed before choosing the destination segment
- confidence: sure

## Connector end labels use a different color from the connector label
- where: packages/diagram-formats/src/drawXml/writeEdge.ts:97 (writeEdge)
- scenario: An edge with a red label style and a multiplicity at each end writes red on the main edge only. The multiplicities are separate mxCell vertices with their own style and fall back to the draw app's font color.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/writeXml.ts
- size: function
- cause: separate label cells omit the resolved edge label color
- confidence: sure

## Straight connectors with routing disabled import as orthogonal
- where: packages/diagram-formats/src/drawXml/readStyle.ts:141 (routerOf)
- scenario: A draw app edge retaining `edgeStyle=orthogonalEdgeStyle` with `noEdgeStyle=1` imports as orthogonal, even though routing is disabled in the source. The vocabulary silently treats the overriding flag as inert.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/drawXml/vocabulary.ts
- size: function
- cause: router selection ignores the override
- confidence: sure

## Swimlane header depth disappears without a loss warning
- where: packages/diagram-formats/src/drawXml/vocabulary.ts:97 (REGION_KEYS)
- scenario: A labeled swimlane with a manually enlarged `startSize=80` imports with the diagram's normal title header. Its original depth is used only in pool recognition and is never retained or reported as lost.
- evidence: read
- severity: low
- size: function
- cause: recognition-only key classified as preserved
- confidence: sure

## Placeholder references suppress warnings for discarded tooltips
- where: packages/diagram-formats/src/drawXml/cells.ts:62 (extrasOf)
- scenario: A wrapper has `placeholders=1`, a label containing `%tooltip%`, and a tooltip attribute. The expansion deliberately leaves that token as written, while the extras filter assumes the tooltip was shown and omits the loss warning.
- evidence: read
- severity: low
- size: line
- cause: extras use a different placeholder predicate
- confidence: sure

## Files read

packages/diagram-formats/src/drawXml/cellText.ts
packages/diagram-formats/src/drawXml/cells.ts
packages/diagram-formats/src/drawXml/coverage.ts
packages/diagram-formats/src/drawXml/format.ts
packages/diagram-formats/src/drawXml/mapping.ts
packages/diagram-formats/src/drawXml/pageCells.ts
packages/diagram-formats/src/drawXml/read.ts
packages/diagram-formats/src/drawXml/readPage.ts
packages/diagram-formats/src/drawXml/readStyle.ts
packages/diagram-formats/src/drawXml/style.ts
packages/diagram-formats/src/drawXml/vocabulary.ts
packages/diagram-formats/src/drawXml/write.ts
packages/diagram-formats/src/drawXml/writeEdge.ts
packages/diagram-formats/src/drawXml/writePage.ts
packages/diagram-formats/src/drawXml/writeStyle.ts
packages/diagram-formats/src/drawXml/writeXml.ts
<!-- done: 9 findings, files read: 16 -->
