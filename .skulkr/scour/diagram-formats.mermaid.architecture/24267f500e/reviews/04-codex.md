## Architecture export strips nonbreaking spaces from title boundaries
- where: packages/diagram-formats/src/mermaid/architecture/write.ts:19 (trimmed)
- scenario: Import `service app[&nbsp;App&nbsp;]` and export it again. The reader deliberately preserves both nonbreaking spaces in the node label, but the writer's JavaScript trim removes them. The writer can represent them as entities and should preserve them.
- evidence: read
- severity: low
- size: function
- cause: JavaScript trim removes nonbreaking spaces
- confidence: sure

## Architecture export silently replaces group endpoint ports
- where: packages/diagram-formats/src/mermaid/architecture/write.ts:80 (ArchWriter.end)
- scenario: Export an edge from a nonempty group with `fromPort: 'n'`. The writer puts `T` on the service proxy without an export warning, but ArchReader.end always strips the side on a group endpoint. A supported compass port should either survive or be reported as lost during export.
- evidence: read
- severity: medium
- size: function
- cause: port validation ignores endpoint kind
- confidence: sure

## Block statements drop node IDs beginning with a keyword followed by a non-ASCII letter
- where: packages/diagram-formats/src/mermaid/block/parse.ts:159 (block)
- scenario: Export a graph with a node named `clickÉquipe`. The writer keeps this Unicode ID. On reimport the ASCII word boundary after `click` matches before `É`, so the node statement is treated as an unsupported click directive and the node disappears.
- evidence: read
- severity: medium
- size: line
- cause: ASCII keyword boundary in a Unicode grammar
- confidence: sure

## Nested columns auto keeps the previous fixed column count
- where: packages/diagram-formats/src/mermaid/block/read.ts:115 (BlockReader.walk)
- scenario: Put `columns 2` and then `columns auto` in a group with three blocks. The group stays two columns wide because the auto statement leaves the old override in place. The same sequence at the root clears the override and lays all three blocks in one row.
- evidence: read
- severity: medium
- size: line
- cause: the nested branch never clears an existing entry
- confidence: sure

## An explicit single-column span cannot reset an earlier span
- where: packages/diagram-formats/src/mermaid/block/read.ts:51 (BlockReader.block)
- scenario: With three columns, declare `a:2` and later restate the block as `a:1`. The reader updates other explicit properties of repeated blocks but retains the two-column span. The explicit single-column span should reset it.
- evidence: read
- severity: low
- size: line
- cause: explicit span of one treated as absence
- confidence: sure

## Block export silently discards widths provided by edge roles
- where: packages/diagram-formats/src/mermaid/block/write.ts:136 (BlockWriter.link)
- scenario: Use a diagram theme with a named edge style setting width 5 and export an edge referring to that style. The writer uses its effective width to select a thick link, which reads back as width 3, but checks only the inline colors for the width-loss warning. The same width supplied inline produces the warning.
- evidence: read
- severity: low
- size: line
- cause: width warning ignores the resolved role override
- confidence: sure

## C4 coverage exempts built-in row faces even where export drops them
- where: packages/diagram-formats/src/mermaid/c4/coverage.ts:21 (C4_COVERAGE)
- scenario: Import a C4 element, then apply the name row's bold face to one of its description rows. Export serializes the description as plain text, and reimport always gives description rows the default face. The coverage predicate suppresses the warning based on the face value alone.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/c4/kinds.ts
- size: function
- cause: built-in face exemption ignores row position
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/architecture/coverage.ts
packages/diagram-formats/src/mermaid/architecture/parse.ts
packages/diagram-formats/src/mermaid/architecture/read.ts
packages/diagram-formats/src/mermaid/architecture/write.ts
packages/diagram-formats/src/mermaid/block/coverage.ts
packages/diagram-formats/src/mermaid/block/parse.ts
packages/diagram-formats/src/mermaid/block/read.ts
packages/diagram-formats/src/mermaid/block/write.ts
packages/diagram-formats/src/mermaid/c4/coverage.ts

<!-- done: 7 findings, files read: 9 -->
