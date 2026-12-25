## Packet width is imported from unrelated front matter sections
- where: packages/diagram-formats/src/mermaid/common/setting.ts:31 (settingOf)
- scenario: In a packet diagram, front matter containing a top-level bitsPerRow: 16 or a bitsPerRow: 16 under config.someOtherSection changes the packet width. Only config.packet.bitsPerRow should change it.
- evidence: read
- severity: medium
- size: function
- cause: flat key search ignores YAML nesting
- confidence: sure

## A directive can set packet width through a different key
- where: packages/diagram-formats/src/mermaid/common/setting.ts:36 (settingOf)
- scenario: An init directive containing {"packet":{"maxbitsPerRow":16}} sets bitsPerRow to 16 despite never setting it. The value extraction also accepts bitsPerRow under any section or directive name.
- evidence: read
- severity: medium
- size: function
- cause: unanchored text search bypasses the parsed directive
- confidence: sure

## Escaped quotes truncate GitGraph's initial branch name
- where: packages/diagram-formats/src/mermaid/common/setting.ts:36 (settingOf)
- scenario: An init directive containing {"gitGraph":{"mainBranchName":"team\"blue"}} assigns the branch name team followed by a backslash instead of team"blue. The parsed directive can still suppress the loss warning.
- evidence: read
- severity: low
- size: function
- cause: value extraction stops at escaped quote
- confidence: sure

## Quoted metadata values with escaped quotes can close the block early
- where: packages/diagram-formats/src/mermaid/common/meta.ts:28 (metaEnd)
- scenario: In node metadata @{ label: "Click \"}\" to close", shape: rect }, the escaped quote is treated as the end of the quoted label, and the first } ends the block. The rest of the label and shape should remain inside the metadata.
- evidence: read
- severity: medium
- size: function
- cause: quote scanner and pair parser ignore escaped quotes
- confidence: sure

## YAML comments become part of diagram titles
- where: packages/diagram-formats/src/mermaid/common/header.ts:23 (frontTitle)
- scenario: A front-matter line title: "Orders" # public diagram names the page '"Orders" # public diagram' instead of 'Orders'. The trailing YAML comment prevents the quoted-value branch from matching.
- evidence: read
- severity: medium
- size: function
- cause: YAML scalar detection includes the comment
- confidence: sure

## A UTF-8 BOM hides Mermaid front matter
- where: packages/diagram-formats/src/mermaid/common/header.ts:30 (frontMatter)
- scenario: A UTF-8-with-BOM Mermaid file beginning with a title block makes header detection see --- as the diagram kind. The same file without its BOM imports with the intended title.
- evidence: read
- severity: low
- size: line
- cause: first delimiter must begin at character zero
- confidence: sure

## Whitespace after a style target comma loses the remaining targets
- where: packages/diagram-formats/src/mermaid/common/styles.ts:170 (StyleSheet.statement)
- scenario: In an ER diagram, class Customer, Order active assigns Customer to a class literally named 'Order active' and leaves Order unassigned, so neither receives classDef active's colors. Spaces after the comma should leave both targets assigned to active.
- evidence: read
- severity: medium
- size: function
- cause: target list ends at its first whitespace
- confidence: sure

## Mermaid's escaped dash separators drop the dash pattern
- where: packages/diagram-formats/src/mermaid/common/styles.ts:17 (splitTop)
- scenario: A style such as stroke-dasharray: 5\, 5 uses Mermaid's backslash escape for a comma inside a property. The comma splits the declaration anyway, and dashOf rejects the first fragment 5\, leaving a solid outline.
- evidence: read
- severity: medium
- size: function
- cause: declaration splitter ignores escaped commas
- confidence: sure

## Entity-like text with digits changes on export and reimport
- where: packages/diagram-formats/src/mermaid/common/text.ts:107 (mermaidEscaped)
- scenario: A flowchart node label containing the literal text '&sup2;' exports that substring unchanged and imports it as '²'. A label documenting HTML syntax should keep the literal entity text.
- evidence: read
- severity: medium
- size: line
- cause: ampersand escaping disallows digits in named references
- confidence: sure

## Markdown labels lose literal double underscores inside code
- where: packages/diagram-formats/src/mermaid/common/text.ts:8 (textLines)
- scenario: A Mermaid markdown label whose content includes an inline code span containing __init__ reads that identifier as init. Literal text inside the span should retain its underscores.
- evidence: read
- severity: medium
- size: function
- cause: global removal of emphasis delimiters without Markdown context
- confidence: sure

## ER diagrams reject quoted entity names in relationships
- where: packages/diagram-formats/src/mermaid/er/parse.ts:33 (RELATION)
- scenario: A Mermaid ER relationship such as "Customer Account" ||--o{ INVOICE : receives throws instead of creating a Customer Account entity linked to INVOICE. A declaration with the same quoted entity name also fails.
- evidence: read
- severity: medium
- size: function
- cause: declaration and relationship patterns only accept bare ASCII identifiers
- confidence: sure

## A field-only ER entity loses its first attribute
- where: packages/diagram-formats/src/mermaid/er/write.ts:26 (entityParts)
- scenario: A node with id Customer and rows containing only the field int id PK exports as Customer["int id PK"]. Reimport gives a name row and no attribute. With no name row, the node ID can supply the entity name and the field can remain an attribute.
- evidence: read
- severity: medium
- size: function
- cause: first field is consumed as the entity name
- confidence: sure

## Flowchart export silently replaces explicit edge IDs it cannot spell
- where: packages/diagram-formats/src/mermaid/flowchart/coverage.ts:20 (FLOWCHART_COVERAGE)
- scenario: An edge from a to b with id 'billing step' is excluded from namedEdges, so the writer omits its ID and the reader generates a different one. Coverage declares every ID kept and the export gives no warning about losing the explicit ID.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/flowchart/write.ts
- size: function
- cause: coverage assumes IDs excluded by the writer are preserved
- confidence: sure

## Flowchart cluster rows return as part of the title
- where: packages/diagram-formats/src/mermaid/flowchart/coverage.ts:25 (FLOWCHART_COVERAGE)
- scenario: A labeled cluster with a separate field row exports its label and field text together in the subgraph title. The reader puts all of it in the container label and supplies no rows. Coverage marks rows kept, so the structural loss is silent.
- evidence: read
- severity: medium
- size: line
- cause: coverage treats flattened subgraph title text as preserved rows
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/common/header.ts
packages/diagram-formats/src/mermaid/common/lines.ts
packages/diagram-formats/src/mermaid/common/meta.ts
packages/diagram-formats/src/mermaid/common/number.ts
packages/diagram-formats/src/mermaid/common/setting.ts
packages/diagram-formats/src/mermaid/common/spellings.ts
packages/diagram-formats/src/mermaid/common/styles.ts
packages/diagram-formats/src/mermaid/common/text.ts
packages/diagram-formats/src/mermaid/er/coverage.ts
packages/diagram-formats/src/mermaid/er/parse.ts
packages/diagram-formats/src/mermaid/er/read.ts
packages/diagram-formats/src/mermaid/er/write.ts
packages/diagram-formats/src/mermaid/flowchart/coverage.ts
<!-- done: 14 findings, files read: 13 -->
