## Architecture export silently loses explicit ports on group endpoints
- where: packages/diagram-formats/src/mermaid/architecture/write.ts:80 (ArchWriter.end)
- scenario: Export an edge from a container with a direct service and fromPort 'n'. Export writes the service's {group}:T with no port-loss warning, but reimport discards T for the group endpoint. Export should warn about the port it cannot preserve.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/architecture/coverage.ts
- size: function
- cause: compass-port validation ignores endpoint kind
- confidence: sure

## Architecture export silently turns routed fallback ports into fixed ports
- where: packages/diagram-formats/src/mermaid/architecture/coverage.ts:28 (ARCHITECTURE_COVERAGE)
- scenario: Export a routed edge between services with routedPorts { from: 'n', to: 's' } and neither explicit endpoint port set. The writer emits those sides and reimport sets fromPort/toPort, losing the distinction between cached routing choices and explicit ports. Export should warn about the conversion.
- evidence: read
- severity: medium
- size: line
- cause: routed ports classified as preserved
- confidence: sure

## Nested columns auto leaves the previous column count active
- where: packages/diagram-formats/src/mermaid/block/read.ts:118 (BlockReader.walk)
- scenario: In block:g, put columns 1 followed by columns auto and then a and b. The group still lays out in one column. The documented auto setting should leave the count unset, as the same sequence does at the top level.
- evidence: read
- severity: medium
- size: line
- cause: nested column overrides only write numeric values
- confidence: sure

## Explicit span 1 cannot reset a previously declared span
- where: packages/diagram-formats/src/mermaid/block/read.ts:51 (BlockReader.block)
- scenario: Declare a:2 and later use a["Updated"]:1 --> b. The link endpoint updates the existing block's label but its explicit span of one leaves the block two columns wide. Omitted spans should leave the prior span alone, while an explicit 1 should reset it.
- evidence: read
- severity: medium
- size: line
- cause: explicit default span treated as an omitted span
- confidence: sure

## An arrow redeclaration leaves the previous block outline in place
- where: packages/diagram-formats/src/mermaid/block/read.ts:46 (BlockReader.block)
- scenario: Declare a{"Decision"} and then a<["Next"]>(right) --> b. The existing block takes the new label and emits the warning that arrow blocks read as rectangles, but remains a diamond.
- evidence: read
- severity: low
- size: line
- cause: arrow fallback warns without setting the outline
- confidence: sure

## The space tokenizer splits dotted IDs beginning with space
- where: packages/diagram-formats/src/mermaid/block/parse.ts:119 (LineReader.read)
- scenario: Read block-beta with a line space.api["API"]. The space special case consumes space, then the block lexer throws at .api. The block ID grammar accepts dotted IDs and should tokenize space.api as one ID.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/block/write.ts
- size: line
- cause: space keyword boundary excludes the dot allowed in block IDs
- confidence: sure

## Multiline connector labels are silently flattened on round trip
- where: packages/diagram-formats/src/mermaid/block/read.ts:72 (BlockReader.link)
- scenario: Export a connector labeled "Request\n(optional)". The writer encodes the newline, but on reading the text the reader joins the decoded lines with a space. The exported label should survive or the writer should warn about flattening.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/block/write.ts
- size: line
- cause: decoded label lines are joined with spaces
- confidence: sure

## C4 suppresses warnings for font styles that change on export
- where: packages/diagram-formats/src/mermaid/c4/coverage.ts:21 (C4_COVERAGE)
- scenario: Write a C4 system whose name row has style { fontSize: 10 }, or whose description row has style { bold: true }. Both styles are accepted as native faces, but the reader makes the name bold and the description unstyled. Warn for styles that the row's actual C4 role does not preserve.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/c4/kinds.ts, packages/diagram-formats/src/mermaid/c4/write.ts
- size: function
- cause: face exemption ignores the row's role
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

<!-- done: 8 findings, files read: 9 -->
