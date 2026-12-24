## An accessibility-looking service ID makes its outgoing edges disappear
- where: packages/diagram-formats/src/mermaid/architecture/parse.ts:35 (parseArchitecture)
- scenario: Declare `service accTitle[Title]` and `service api[API]`, then connect them with `accTitle:R --> L:api`. The declaration survives, but the connector is consumed as an accessible title. The imported page even takes `R --> L:api` as its name if it has no other title.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/lines.ts
- size: function
- cause: accessibility statements consumed before architecture syntax is considered
- confidence: sure

## Architecture round trips strip nonbreaking spaces from service labels
- where: packages/diagram-formats/src/mermaid/architecture/write.ts:73 (ArchWriter.node)
- scenario: Import `service api[&nbsp;API&nbsp;]` and export the page. The reader deliberately preserves the two nonbreaking spaces during entity decoding, but the writer's trim removes them. Reimport changes the stored label from padded `API` to plain `API`.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/architecture/parse.ts
- size: function
- cause: architecture title trimming disagrees with markup whitespace handling
- confidence: sure

## Architecture export hides changes to junction dimensions
- where: packages/diagram-formats/src/mermaid/architecture/coverage.ts:9 (ARCHITECTURE_COVERAGE)
- scenario: Import a junction and enlarge its minimum width from 12 to 36 before exporting. The writer emits a junction and the importer resets its width to 12. The coverage predicate exempts all start nodes and skips the warning for the changed width.
- evidence: read
- severity: low
- size: function
- cause: size exemptions match outline alone
- confidence: sure

## Architecture export accepts group ports without warning that they will be lost
- where: packages/diagram-formats/src/mermaid/architecture/write.ts:90 (ArchWriter.edge)
- scenario: Export an edge attached to the north port of a group with a service inside. The writer names the service's top side with `{group}` and returns no port-loss warning because `n` is supported on services. Reimport discards the port at a group endpoint and attaches to the group box wherever layout chooses.
- evidence: read
- severity: low
- size: function
- cause: compass-port validation ignores endpoint kind
- confidence: sure

## A nested columns auto leaves the previous fixed count in force
- where: packages/diagram-formats/src/mermaid/block/read.ts:118 (BlockReader.walk)
- scenario: In a group with three blocks, put `columns 1` followed by `columns auto`. The group still lays out in one column because its entry in clusterColumns survives. The same sequence at the root resets to automatic columns, and the README says auto leaves the count unset.
- evidence: read
- severity: medium
- size: line
- cause: nested column counts are only assigned and never cleared
- confidence: sure

## Block export can drop a node whose ID starts with direction or click followed by a Unicode letter
- where: packages/diagram-formats/src/mermaid/block/write.ts:15 (BLOCK_ID)
- scenario: Export a node with ID `directionÉtage` and label `Étage`. The writer preserves the ID, but the parser's ASCII word boundary after `direction` succeeds before `É`. Import drops the entire node declaration as an unsupported direction statement.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/block/parse.ts
- size: line
- cause: statement detection uses ASCII identifier boundaries
- confidence: sure

## Block edge labels lose line breaks without an export warning
- where: packages/diagram-formats/src/mermaid/block/write.ts:143 (BlockWriter.link)
- scenario: Export a connector whose label is `Review\nrequired`. The writer escapes the break into the label and marks labels as kept, but the reader decodes it and joins the lines with a space. The connector comes back as `Review required` without any export warning.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/block/read.ts
- size: function
- cause: edge label decoding flattens the writer's escaped breaks
- confidence: sure

## Block export silently approximates a nonstandard edge width inherited from the document theme
- where: packages/diagram-formats/src/mermaid/block/write.ts:136 (BlockWriter.link)
- scenario: Export a document with a theme whose default edge width is 6 and a connector with no width override. The writer sees the resolved 6 and emits a thick connector. Reimport gives that connector width 3, but the warning checks only the connector's own colors and never fires.
- evidence: read
- severity: low
- size: function
- cause: width loss check ignores the resolved edge style
- confidence: sure

## A repeated block declaration cannot reset a span to one
- where: packages/diagram-formats/src/mermaid/block/read.ts:51 (BlockReader.block)
- scenario: In a three-column grid, declare `a:2`, then update it via `a["Updated"]:1` before declaring `b`. The new label takes effect, but `a` still spans two cells and pushes `b` to the third column. An explicit one-column span should clear the prior span.
- evidence: read
- severity: low
- size: function
- cause: explicit span one is treated as an omitted span
- confidence: sure

## C4 export silently drops bold formatting from description rows
- where: packages/diagram-formats/src/mermaid/c4/coverage.ts:21 (C4_COVERAGE)
- scenario: Import `System(api, "API", "Handles requests")` and set the description label row's style to `{ bold: true }`. The coverage table exempts every bold label row because bold is used for C4 names. On reimport the name is bold and the description is plain, with no export warning for the dropped formatting.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/c4/write.ts
- size: function
- cause: the row-style exemption ignores the row's role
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
