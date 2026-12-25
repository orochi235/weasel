## Kanban export silently drops a card's membership in additional columns
- where: packages/diagram-formats/src/mermaid/kanban/write.ts:45 (KanbanWriter.constructor)
- scenario: Export a pool with the same card ID in two lanes' members. The card appears in the first lane only, but export reports no membership loss since the node was written.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/kanban/write.ts
- size: line
- cause: deduplication silently skips repeated membership
- confidence: sure

## Mind map export misdiagnoses regenerated IDs when a shaped node reserves a positional ID
- where: packages/diagram-formats/src/mermaid/mindmap/write.ts:46 (writeMindmap)
- scenario: Export plain root n1_2 with shaped child n1. Both IDs round-trip because readMindmap reserves n1 before minting the root ID, yet export warns that the plain root's ID was dropped.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/mindmap/write.ts
- size: function
- cause: export predicts generated IDs without explicit reservations
- confidence: sure

## Packet export discards an explicit row-width setting of 32
- where: packages/diagram-formats/src/mermaid/packet/write.ts:12 (bitsPerRow)
- scenario: Set Bits per row to 32 through packetSchema or import a packet with bitsPerRow: 32 in its configuration. Export and reimport clears the explicit setting, so the editor shows an unset field despite the chosen value.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/packet/write.ts
- size: line
- cause: explicit value collapsed into renderer default
- confidence: sure

## Radar import repeats a single keyed value across duplicate axes
- where: packages/diagram-formats/src/mermaid/radar/parse.ts:81 (resolve)
- scenario: Import an axis line declaring speed and then another axis line also declaring speed, followed by curve c{speed: 3}. Import succeeds with two indistinguishable axis IDs and assigns the one keyed value to both. It should flag the repeated declaration before resolving the curve.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/radar/parse.ts
- size: function
- cause: axis declarations bypass uniqueness validation
- confidence: sure

## Quadrant imports a high-only axis that its writer drops
- where: packages/diagram-formats/src/mermaid/quadrant/parse.ts:24 (axisOf)
- scenario: Import a chart with x-axis --> High. The reader gives it an x axis with only high set. Export drops the axis, so the next import loses High. The reader and writer should agree on whether this form is supported.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/quadrant/write.ts
- size: design
- cause: mismatched axis grammar and export constraints
- confidence: sure

## Requirement export turns an ordinary field into accessibility metadata
- where: packages/diagram-formats/src/mermaid/requirement/write.ts:88 (writeRequirementDiagram)
- scenario: Export a requirement with a field row labeled accTitle and value Reset instructions. Reimport consumes that line before parsing the block, loses the field, and can rename the page to Reset instructions. A field inside a block should stay a field.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/requirement/parse.ts, packages/diagram-formats/src/mermaid/common/lines.ts
- size: function
- cause: accessibility preprocessing ignores block scope
- confidence: sure

## Requirement export silently renames boxes with matching visible names
- where: packages/diagram-formats/src/mermaid/requirement/write.ts:65 (blockNames)
- scenario: Export two boxes with different IDs whose name rows both say Login. The second reimports with a displayed name of Login 2 and export provides no warning of the label change.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/requirement/write.ts
- size: line
- cause: collision suffix changes visible names without warning
- confidence: sure

## Sankey import rejects line breaks inside quoted CSV names
- where: packages/diagram-formats/src/mermaid/sankey/read.ts:45 (readMermaidSankey)
- scenario: Paste a CSV link from a spreadsheet with a source cell containing a hard line break, such as a quoted North newline America, followed by ,Warehouse,10. The reader sends the first physical line to csvFields on its own and throws an unclosed-field error instead of parsing the complete quoted record.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/sankey/read.ts
- size: function
- cause: physical line splitting precedes CSV quote parsing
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

<!-- done: 8 findings, files read: 27 -->
