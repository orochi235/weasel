## Configuration values in unrelated sections override Mermaid diagram settings
- where: packages/diagram-formats/src/mermaid/common/setting.ts:27 (settingOf)
- scenario: A packet diagram has front matter with `config.packet.bitsPerRow: 32` and later an init directive with `bitsPerRow: 16` under an unrelated section. The importer uses 16 because it searches by key alone. A similarly named directive key such as `otherBitsPerRow` with a matching suffix also has no left token boundary in the search when the suffix case matches.
- evidence: read
- severity: medium
- size: function
- cause: key extraction ignores configuration nesting and token boundaries
- confidence: sure

## YAML comments become part of front matter titles
- where: packages/diagram-formats/src/mermaid/common/header.ts:23 (frontTitle)
- scenario: Front matter with `title: Checkout # shown on the page` names the imported page `Checkout # shown on the page`. YAML gives the title `Checkout`. A quoted title followed by the same comment retains its surrounding quotes as well.
- evidence: read
- severity: medium
- size: function
- cause: scalar extraction includes YAML comments
- confidence: sure

## YAML-escaped metadata quotes can truncate a node label at a brace
- where: packages/diagram-formats/src/mermaid/common/meta.ts:21 (metaEnd)
- scenario: Flowchart metadata `A@{ label: "She said \"use }\"" }` is cut at the brace inside the label because the scanner closes the quoted value at the escaped quote. A YAML single-quoted value such as `'It''s ready'` also retains both interior apostrophes in metaOf instead of decoding one apostrophe.
- evidence: read
- severity: medium
- size: function
- cause: metadata scanner and parser ignore YAML quote escapes
- confidence: sure

## Whitespace within a class assignment list loses styles on later nodes
- where: packages/diagram-formats/src/mermaid/common/styles.ts:169 (StyleSheet.statement)
- scenario: In an ER diagram, `class A, B important` assigns the literal class name `B important` to A and never assigns important to B. With a classDef for important, both nodes should get its colors.
- evidence: read
- severity: medium
- size: function
- cause: the ID list is read as one whitespace-delimited token
- confidence: sure

## Escaped commas in dash arrays truncate the dash pattern
- where: packages/diagram-formats/src/mermaid/common/styles.ts:17 (splitTop)
- scenario: A Mermaid style with `stroke-dasharray:5\,3` uses Mermaid's escaped-comma spelling for a two-length dash. The property splitter cuts at the escaped comma, leaving `5\` as the dash value and `3` as a separate property. The numeric reader then drops the dash.
- evidence: read
- severity: medium
- size: function
- cause: style splitting ignores escaped separators
- confidence: sure

## Quoted ER entity names are rejected in declarations and relationships
- where: packages/diagram-formats/src/mermaid/er/parse.ts:33 (parseErDiagram)
- scenario: An ER diagram declaring `"Order Item" {` with attributes, or relating `ORDER ||--|{ "Order Item" : contains`, fails to import. Mermaid permits double-quoted entity names containing spaces, but both regexes require bare word characters or hyphens.
- evidence: read
- severity: medium
- size: design
- cause: entity tokens are restricted to bare ASCII names
- confidence: sure

## An ER export consumes the first field as the entity name when rows have no name row
- where: packages/diagram-formats/src/mermaid/er/write.ts:23 (entityParts)
- scenario: A typed graph node with ID `customer` and rows starting with `{ kind: 'field', label: 'string', value: 'email' }` exports with the alias `string email` and no email attribute. The ID can supply the entity name and the field can be written intact as an attribute.
- evidence: read
- severity: medium
- size: function
- cause: the first field is consumed unconditionally as a name row
- confidence: sure

## Flowchart coverage misses silently replaced explicit edge IDs
- where: packages/diagram-formats/src/mermaid/flowchart/coverage.ts:20 (FLOWCHART_COVERAGE)
- scenario: A graph with nodes `a` and `b` and an edge explicitly named `checkout complete` exports without that name. The writer omits IDs that mermaidIds would change and reimport mints `a-b`. Coverage marks every edge ID kept, so this replacement has no loss warning.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/flowchart/write.ts
- size: function
- cause: coverage assumes edge ID preservation even when the writer suppresses the ID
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
<!-- done: 8 findings, files read: 13 -->
