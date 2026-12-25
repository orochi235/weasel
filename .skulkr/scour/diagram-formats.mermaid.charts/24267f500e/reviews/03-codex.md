## Kanban lane ID renaming can consume a later lane's original ID
- where: packages/diagram-formats/src/mermaid/kanban/write.ts:55 (KanbanWriter.constructor)
- scenario: A card has ID todo and the lanes have IDs todo and todo_2 in that order. The first lane takes todo_2, forcing the second lane off its otherwise valid ID. Reloading assigns todo_2 to the wrong lane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: future lane IDs are unreserved during collision resolution
- confidence: sure

## Kanban export silently removes a card from its second column
- where: packages/diagram-formats/src/mermaid/kanban/write.ts:47 (KanbanWriter.constructor)
- scenario: Two lane member lists include the same card, for example a task listed under both Frontend and Release. Only the first column gets the card and the export emits no membership-loss warning. The final unplaced-node check sees the card as written.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: membership deduplication bypasses loss reporting
- confidence: sure

## Mind map export disconnects branches when an earlier cross-link claims their parent
- where: packages/diagram-formats/src/mermaid/mindmap/write.ts:29 (writeMindmap)
- scenario: Export nodes Root, A and B with edges B→A, A→B, Root→A in that order. The first two edges claim both branch nodes, so the writer discards Root→A and writes Root alone. Following the graph from Root could retain all three nodes by dropping B→A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent selection precedes traversal from the root
- confidence: sure

## Packet export silently turns an empty-labeled field into a gap
- where: packages/diagram-formats/src/mermaid/packet/write.ts:35 (writeMermaidPacket)
- scenario: Clear the label of an existing packet field using the plot label editor. The plot still draws the field's box. Mermaid export emits the same empty quoted label used for gaps, and importing that export removes the field with no warning.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/packet/read.ts
- size: function
- cause: empty field labels share the gap representation
- confidence: sure

## Quadrant export discards a high-only axis label that its reader supports
- where: packages/diagram-formats/src/mermaid/quadrant/write.ts:16 (axisLine)
- scenario: Import a quadrant chart with x-axis --> High. axisOf produces an x axis with high set and low absent. Export drops the whole axis, although the reader already accepts the delimiter with an empty left side.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: writer requires an optional low endpoint
- confidence: sure

## Pie slice labels containing literal digit-bearing entities can merge on reload
- where: packages/diagram-formats/src/mermaid/pie/write.ts:17 (writeMermaidPie)
- scenario: Export slices named literal &frac12; and ½. Both labels pass the writer's duplicate check. The shared quoting helper leaves &frac12; unescaped, import decodes it to ½, and the reader drops the second slice. The two distinct input labels should stay distinct.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/text.ts
- size: line
- cause: entity escape matcher excludes digits in named references
- confidence: sure

## Radar accepts duplicate axis IDs and repeats a keyed value across both axes
- where: packages/diagram-formats/src/mermaid/radar/parse.ts:148 (parseRadarBody)
- scenario: Import axis cost["Fixed cost"], cost["Variable cost"] and curve plan{cost: 3}. The curve ends with two values of 3 even though it supplies only one mapping and the ID cannot distinguish the two dimensions. The parser should reject the duplicate axis ID, as the plot editor does on renaming.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axes are never checked for duplicate IDs
- confidence: sure

## Requirement fields named accTitle and accDescr disappear before block parsing
- where: packages/diagram-formats/src/mermaid/requirement/parse.ts:34 (parseRequirementDiagram)
- scenario: Export a node with a field row labeled accTitle and value "Reader title". The writer emits accTitle: Reader title inside the block. The source scanner consumes it as page-level accessibility text, so re-import loses the row and can rename an otherwise unnamed page.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/requirement/write.ts, packages/diagram-formats/src/mermaid/common/lines.ts
- size: function
- cause: accessibility statements are recognized inside requirement blocks
- confidence: sure

## Requirement export silently renames distinct blocks after a duplicate consumes their name
- where: packages/diagram-formats/src/mermaid/requirement/write.ts:70 (blockNames)
- scenario: Export requirements with name rows Login, Login, and Login 2. The second Login takes Login 2, and the third block becomes Login 2 2. Export changes the visible name of a block whose label was unique, without warning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate names are numbered without reserving original names or reporting changes
- confidence: sure

## Sankey import rejects CSV links with multiline quoted labels
- where: packages/diagram-formats/src/mermaid/sankey/read.ts:45 (readMermaidSankey)
- scenario: Import a CSV link whose quoted source label spans two physical lines, as in an exported CSV cell with a manual line break. The first line is parsed in isolation and throws an unterminated-field error. The complete quoted field should be read as part of one CSV record.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical lines are treated as CSV records before checking quote state
- confidence: sure

## Mind map export silently rewrites a bracketed node's non-ASCII ID
- where: packages/diagram-formats/src/mermaid/mindmap/write.ts:55 (writeMindmap)
- scenario: Export an ellipse with ID café and label Café. Its written ID is caf, so re-import changes its identity. Coverage marks IDs as kept and the writer only reports ID loss for plain nodes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shaped node ID sanitization bypasses loss reporting
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/journey/read.ts
packages/diagram-formats/src/mermaid/journey/write.ts
packages/diagram-formats/src/mermaid/kanban/coverage.ts
packages/diagram-formats/src/mermaid/kanban/parse.ts
packages/diagram-formats/src/mermaid/kanban/read.ts
packages/diagram-formats/src/mermaid/kanban/write.ts
packages/diagram-formats/src/mermaid/mindmap/coverage.ts
packages/diagram-formats/src/mermaid/mindmap/parse.ts
packages/diagram-formats/src/mermaid/mindmap/read.ts
packages/diagram-formats/src/mermaid/mindmap/write.ts
packages/diagram-formats/src/mermaid/packet/read.ts
packages/diagram-formats/src/mermaid/packet/write.ts
packages/diagram-formats/src/mermaid/pie/read.ts
packages/diagram-formats/src/mermaid/pie/write.ts
packages/diagram-formats/src/mermaid/plotCoverage.ts
packages/diagram-formats/src/mermaid/plots.fixture.ts
packages/diagram-formats/src/mermaid/quadrant/parse.ts
packages/diagram-formats/src/mermaid/quadrant/read.ts
packages/diagram-formats/src/mermaid/quadrant/write.ts
packages/diagram-formats/src/mermaid/radar/parse.ts
packages/diagram-formats/src/mermaid/radar/read.ts
packages/diagram-formats/src/mermaid/radar/write.ts
packages/diagram-formats/src/mermaid/requirement/coverage.ts
packages/diagram-formats/src/mermaid/requirement/parse.ts
packages/diagram-formats/src/mermaid/requirement/read.ts
packages/diagram-formats/src/mermaid/requirement/write.ts
packages/diagram-formats/src/mermaid/sankey/read.ts

<!-- done: 11 findings, files read: 27 -->
