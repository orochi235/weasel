## Journey section headings lose colons on export
- where: packages/diagram-formats/src/mermaid/journey/write.ts:51 (writeMermaidJourney)
- scenario: Read a journey with `section Phase 1: Setup` and export it. The reader accepts the full heading, but the writer changes it to `Phase 1 Setup` even though the colon is unambiguous on a section line.
- evidence: read
- severity: low
- size: line
- cause: task delimiter filtering applied to section headings
- confidence: sure

## Kanban drops a card's membership in its second column without warning
- where: packages/diagram-formats/src/mermaid/kanban/write.ts:47 (KanbanWriter.constructor)
- scenario: Export a graph whose pool lanes Backlog and Urgent both list the same task. The writer emits the task under Backlog only. The final check for unwritten cards sees it there and reports no loss of its Urgent membership.
- evidence: read
- severity: medium
- size: line
- cause: duplicate placement is discarded without a warning
- confidence: sure

## Radar reuses one keyed value for two axes with the same ID
- where: packages/diagram-formats/src/mermaid/radar/parse.ts:73 (resolve)
- scenario: Combine two copied axis declarations as `axis speed["Top speed"], speed["Cruising speed"]` and add `curve car{speed: 90}`. Import silently gives both axes 90, although the two axis positions cannot be addressed separately and the reader promises a value per axis. The duplicate should be diagnosed at its declaration.
- evidence: read
- severity: medium
- size: function
- cause: keyed curve resolution assumes unique axis identifiers
- confidence: sure

## Requirement fields named accTitle or accDescr disappear during round-trip
- where: packages/diagram-formats/src/mermaid/requirement/parse.ts:34 (parseRequirementDiagram)
- scenario: Export a requirement node with a field row labeled `accTitle` and value `Mobile access`. The writer emits `accTitle: Mobile access` inside the block. The shared scanner removes it before block parsing, so the field disappears and can become the page name instead.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/lines.ts, packages/diagram-formats/src/mermaid/requirement/parse.ts
- size: function
- cause: global accessibility directives are recognized inside requirement blocks
- confidence: sure

## Duplicate requirement display names are renamed without warning
- where: packages/diagram-formats/src/mermaid/requirement/write.ts:65 (blockNames)
- scenario: Export two nodes with distinct IDs and identical name rows `Review`. Their edges stay distinct, but one visible name comes back as `Review 2` without any warning about the changed content.
- evidence: read
- severity: low
- size: line
- cause: collision suffix is added silently
- confidence: sure

## Sankey import splits quote-delimited CSV fields at line breaks
- where: packages/diagram-formats/src/mermaid/sankey/read.ts:45 (readMermaidSankey)
- scenario: Paste a CSV row whose quoted source name is `Customer` followed by a line break and `support`, with target `Resolved` and value `5`. CSV quote rules keep this as one record, but the reader sends each physical line to csvFields independently and throws that the first quote never closed.
- evidence: read
- severity: medium
- size: function
- cause: physical lines are treated as complete CSV records before parsing quotes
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
<!-- done: 6 findings, files read: 27 -->
