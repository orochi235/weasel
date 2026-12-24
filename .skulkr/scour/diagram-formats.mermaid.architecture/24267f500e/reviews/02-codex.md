## Architecture export silently loses compass ports on group endpoints
- where: packages/diagram-formats/src/mermaid/architecture/write.ts:91 (ArchWriter.edge)
- scenario: Export an edge from a populated container with fromPort 'n'. The writer emits its service with {group}:T and gives no warning because 'n' is a recognized compass port. ArchReader.end drops that port on import and lets layout pick a side. The export should warn that the container's port is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: port validation ignores the endpoint kind
- confidence: sure

## Custom junction sizes disappear without an export warning
- where: packages/diagram-formats/src/mermaid/architecture/coverage.ts:9 (ARCHITECTURE_COVERAGE)
- scenario: Export an unlabeled start node sized 24 by 48 with padding 4. The coverage exempts its size and padding and the junction reads back at 12 by 24 with zero padding. Only values that match the imported junction geometry should be exempt from the loss warning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: junction geometry exemption checks only the outline
- confidence: sure

## Architecture export strips nonbreaking spaces that import can preserve
- where: packages/diagram-formats/src/mermaid/architecture/write.ts:20 (trimmed)
- scenario: Import a service titled `[&nbsp;API&nbsp;]`, then export it. Import preserves the two nonbreaking spaces, but export trims them and the next import returns plain API. The writer should preserve these spaces in the entity form the reader supports.
- evidence: read
- severity: low
- fix:
- size: function
- cause: title trimming treats nonbreaking spaces as disposable whitespace
- confidence: sure

## Dotted block identifiers beginning with space fail to parse
- where: packages/diagram-formats/src/mermaid/block/parse.ts:119 (LineReader.read)
- scenario: Read `space.api["API"]` or link to `space.api`. The block identifier grammar accepts dots, but the space matcher consumes the prefix and leaves a leading dot that block() rejects. The complete identifier should be read as a block.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/block/write.ts
- size: line
- cause: space token boundary omits the dot permitted in identifiers
- confidence: sure

## Blocks named click or direction can disappear during import
- where: packages/diagram-formats/src/mermaid/block/parse.ts:159 (block)
- scenario: Read `direction["Direction"]` or `click["Click"]`. The parser classifies each as an unsupported command and drops the block, although the identifier and shape are valid for LineReader. Command detection should distinguish declarations and links from commands.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/block/write.ts
- size: function
- cause: statement dispatch tests only a word boundary
- confidence: sure

## Nested columns auto leaves the previous column count active
- where: packages/diagram-formats/src/mermaid/block/read.ts:118 (BlockReader.walk)
- scenario: Declare `columns 2` and then `columns auto` in the same group containing three blocks. The group retains two columns and wraps, although the same directives at the top level clear the count and the documented auto setting leaves it unset.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nested column updates skip the reset case
- confidence: sure

## An explicit one-column span cannot replace an earlier span
- where: packages/diagram-formats/src/mermaid/block/read.ts:51 (BlockReader.block)
- scenario: Declare `a:2` and later `a["Updated"]:1` in a grid with three columns. The second declaration updates the label but leaves the earlier two-column span. Explicit span 1 should reset the span, while an omitted span on a reference should preserve it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: span updates ignore explicit defaults
- confidence: sure

## Arrow declarations keep a previously declared non-rectangular outline
- where: packages/diagram-formats/src/mermaid/block/read.ts:46 (BlockReader.block)
- scenario: Declare `a("Service")` and later `a<["Next"]>(right)`. The importer reports the arrow was read as a rectangle, but leaves the earlier rounded outline. A replacement arrow declaration should use the same rectangle fallback as a fresh arrow.
- evidence: read
- severity: low
- fix:
- size: line
- cause: arrow fallback relies on new-node initialization
- confidence: sure

## Multiline block link labels are flattened without a warning
- where: packages/diagram-formats/src/mermaid/block/write.ts:145 (BlockWriter.link)
- scenario: Export an edge labeled with two lines such as Requests followed by per second. The writer escapes the newline, then the reader converts the resulting lines to a single space-separated label. Export should report the loss of the line break.
- evidence: read
- severity: low
- fix:
- size: line
- cause: label export assumes quoted text preserves line breaks
- confidence: sure

## C4 export suppresses style loss warnings for arbitrary bold or small rows
- where: packages/diagram-formats/src/mermaid/c4/coverage.ts:21 (C4_COVERAGE)
- scenario: Export a C4 node with a bold name and a bold description row. Coverage recognizes both as the built-in bold face and issues no style loss warning, but import only gives the name that face. The exemption should apply only to rows whose C4 role restores the face.
- evidence: read
- severity: low
- fix:
- size: design
- cause: implicit C4 face matching ignores row position and role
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

<!-- done: 10 findings, files read: 9 -->
