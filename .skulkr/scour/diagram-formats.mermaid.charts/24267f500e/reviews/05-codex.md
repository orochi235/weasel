## Journey export loses leading unnamed empty sections
- where: packages/diagram-formats/src/mermaid/journey/write.ts:49 (writeMermaidJourney)
- scenario: Import a journey with a bare section followed immediately by a named section with tasks. Export omits the first section without warning and reimport has one fewer section.
- evidence: read
- severity: low
- size: function
- cause: unnamed section emitted only through its tasks
- confidence: sure

## Requirement fields named accTitle or accDescr disappear on round trip
- where: packages/diagram-formats/src/mermaid/requirement/write.ts:89 (writeRequirementDiagram)
- scenario: Export a graph node with a field row labeled accTitle and value Review. The writer emits an accessibility statement inside the block, which the shared statement reader removes before requirement fields are parsed.
- evidence: read
- severity: medium
- size: function
- cause: unreserved field keys
- confidence: likely

## Quadrant export drops a high-only axis that import supports
- where: packages/diagram-formats/src/mermaid/quadrant/write.ts:16 (axisLine)
- scenario: Import x-axis --> High. axisOf returns an axis with high set and low absent. Export drops the axis, so the High label disappears even though the reader can read its original spelling.
- evidence: read
- severity: medium
- size: line
- cause: export requires a low endpoint
- confidence: sure

## Explicit downward requirement direction disappears on export
- where: packages/diagram-formats/src/mermaid/requirement/write.ts:83 (writeRequirementDiagram)
- scenario: Import a requirement diagram with direction TB. The page has direction down. Export omits the statement and reimport leaves direction undefined, losing the explicit layout choice that coverage marks kept.
- evidence: read
- severity: low
- size: line
- cause: explicit down treated as an absent setting
- confidence: sure

## Mind map export silently changes supported shaped node IDs
- where: packages/diagram-formats/src/mermaid/mindmap/write.ts:55 (writeMindmap)
- scenario: Export a shaped node with the graph ID release.v2. It is written with a sanitized ID and reimport identifies it as release_v2. The node coverage marks IDs kept, while the writer only warns about dropped IDs on plain nodes.
- evidence: read
- severity: low
- size: line
- cause: shaped ID normalization lacks a warning
- confidence: sure

## Kanban export silently changes column and card IDs
- where: packages/diagram-formats/src/mermaid/kanban/write.ts:54 (KanbanWriter)
- scenario: Export a pool with a lane named review and a card whose node ID is also review. The writer renames the lane to review_2 to satisfy the shared Mermaid namespace. Reimport changes the lane ID without a warning despite lane coverage marking it kept. IDs sanitized by mermaidIds also change silently.
- evidence: read
- severity: low
- size: function
- cause: no loss warning for ID remapping
- confidence: sure

## Kanban round trip drops blank lines and explicit text row boundaries
- where: packages/diagram-formats/src/mermaid/kanban/write.ts:84 (KanbanWriter.card)
- scenario: Export a card with two short label rows, Design and Review. The writer joins them with a space and reimport makes one row Design Review. This changes the card's text layout even though coverage marks label text and rows kept.
- evidence: read
- severity: medium
- size: function
- cause: label rows flattened before automatic wrapping
- confidence: sure

## Sankey import swallows rows whose source starts with accessibility syntax
- where: packages/diagram-formats/src/mermaid/sankey/read.ts:44 (readMermaidSankey)
- scenario: Import a CSV row accTitle: West,East,3. The source field requires no CSV quotes, but the statement pass takes the whole row as accessibility text and the three-unit link is lost.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/sankey/read.ts, packages/diagram-formats/src/mermaid/common/lines.ts
- size: design
- cause: CSV records share diagram-level statement filtering
- confidence: sure

## Radar named curves silently reuse one value for duplicate axes
- where: packages/diagram-formats/src/mermaid/radar/parse.ts:77 (resolve)
- scenario: Declare axis speed["Peak"], speed["Average"] and curve car{speed: 5}. The named curve supplies one measurement, but import creates two coordinates both holding 5 instead of identifying the ambiguous axis ID.
- evidence: read
- severity: medium
- size: function
- cause: named values validated without unique axis IDs
- confidence: sure

## Requirement export drops styling on a block renamed to resolve a collision
- where: packages/diagram-formats/src/mermaid/requirement/write.ts:65 (blockNames)
- scenario: Export two requirement nodes labeled Safety, with a fill on the second. Its export name becomes Safety 2, which the style emitter refuses, dropping the fill even though the original name was a single word. Duplicate renaming itself is silent.
- evidence: read
- severity: low
- size: function
- cause: collision suffix forces a name outside style syntax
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

<!-- done: 10 findings, files read: 27 -->
