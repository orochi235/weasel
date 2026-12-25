## Settings can be read from the wrong section
- where: packages/diagram-formats/src/mermaid/common/setting.ts:31 (settingOf)
- scenario: Packet front matter with config.other.bitsPerRow set to 16 supplies a 16-bit row width even though config.packet never sets it. The same misplaced key in an init directive, or key-like text inside a string, can override a valid packet setting. Only the requested section and key should affect the diagram.
- evidence: read
- severity: medium
- size: function
- cause: unscoped regex lookup in structured configuration
- confidence: sure

## GitGraph init directives truncate branch names containing escaped quotes
- where: packages/diagram-formats/src/mermaid/common/setting.ts:36 (settingOf)
- scenario: Import an init directive whose gitGraph.mainBranchName is the JSON string "Release \"A\"". The regex returns the text through the first escaped quote, while the full JSON parse recognizes the directive as wholly supported and suppresses the dropped-settings warning. The name should read Release "A".
- evidence: read
- severity: medium
- size: function
- cause: value extraction ignores JSON escaping
- confidence: sure

## Escaped commas in dash arrays truncate the dash pattern
- where: packages/diagram-formats/src/mermaid/common/styles.ts:23 (splitTop)
- scenario: Import a node style with Mermaid's comma escape in `stroke-dasharray:5\, 3`. The property splitter separates the second length into a bogus property and leaves a backslash on the first length, so dashOf drops the pattern instead of reading [5, 3].
- evidence: read
- severity: medium
- size: function
- cause: style splitting ignores escaped delimiters
- confidence: sure

## ER attributes fail in the README's inline block form
- where: packages/diagram-formats/src/mermaid/er/parse.ts:34 (parseErDiagram)
- scenario: The package README shows `A { type name PK, FK "comment" }` for an entity with an attribute. Pasting that line below `erDiagram` throws because ENTITY accepts braces on the opening line only when the block is empty.
- evidence: read
- severity: medium
- size: function
- cause: entity grammar requires attributes on separate lines
- confidence: sure

## ER imports reject accented and other non-ASCII entity identifiers
- where: packages/diagram-formats/src/mermaid/er/parse.ts:33 (parseErDiagram)
- scenario: Import `ÉTUDIANT ||--o{ COURS : suit` under `erDiagram`. The relationship and entity alternatives both reject the identifier, so a diagram with localized entity names fails to import. Both alternatives should accept the names Mermaid allows.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/er/write.ts
- size: function
- cause: ASCII-only identifier patterns
- confidence: sure

## Literal named entities containing digits change in exported labels
- where: packages/diagram-formats/src/mermaid/common/text.ts:107 (mermaidEscaped)
- scenario: Export a flowchart with a node whose line is the literal string `&frac12;`. The ampersand remains exposed because the escape rule permits only letters in named references, and readback decodes the label to ½.
- evidence: read
- severity: medium
- size: line
- cause: writer recognizes fewer entity names than the reader
- confidence: sure

## A node cannot clear an inherited dash with stroke-dasharray none
- where: packages/diagram-formats/src/mermaid/common/styles.ts:59 (dashOf)
- scenario: Import a graph whose nodes use a theme with dashed outlines and where one node explicitly sets `stroke-dasharray:none`. The importer discards the override as a nonnumeric length, so the node stays dashed. The CSS keyword should read as an explicit empty dash array.
- evidence: read
- severity: low
- size: line
- cause: valid solid-line keyword handled as an invalid length
- confidence: sure

## Flowchart export silently drops collapsed state on nodes without header rows
- where: packages/diagram-formats/src/mermaid/flowchart/coverage.ts:12 (FLOWCHART_COVERAGE)
- scenario: Export a node with two label rows and `collapsed: true`. The writer emits an ordinary shape containing both rows, and readback has no collapsed flag. The coverage table says the flag is preserved, while the folded-row warning only fires for nodes with a header and hidden rows.
- evidence: read
- severity: low
- size: line
- cause: coverage claims preservation for a flag the format never writes
- confidence: sure

## ER export silently renames IDs read from Mermaid
- where: packages/diagram-formats/src/mermaid/er/coverage.ts:8 (ER_COVERAGE)
- scenario: Read an ER entity declared as `order--item`, then export and read it again. The parser accepts the ID, but the writer changes it to `order_item` and coverage declares it kept. The display name survives as an alias, but callers looking up the original node ID lose it without a warning.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/er/write.ts
- size: line
- cause: different identifier rules on import and export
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

<!-- done: 9 findings, files read: 13 -->
