## A front matter setting from an unrelated YAML section changes the chart
- where: packages/diagram-formats/src/mermaid/common/setting.ts:31 (settingOf)
- scenario: Put the requested key under an unrelated front matter section. The first matching line supplies the chart setting even though it is outside config and the requested section.
- evidence: read
- severity: medium
- size: function
- cause: indentation and parent keys ignored
- confidence: sure

## An unrelated init setting can override the supported setting
- where: packages/diagram-formats/src/mermaid/common/setting.ts:36 (settingOf)
- scenario: Put a parseable value for the requested key under an unrelated section before the supported section in an init directive. The regex takes the unrelated value. The section-aware check only controls warnings.
- evidence: read
- severity: medium
- size: function
- cause: directive value extracted independently of parsed structure
- confidence: sure

## A comma-separated CSS dash list loses its second length
- where: packages/diagram-formats/src/mermaid/common/styles.ts:17 (splitTop)
- scenario: Mermaid style text with `stroke-dasharray:5\,3` uses the Mermaid escaped comma. The splitter treats it as a declaration separator and hands the width reader a stray backslash, dropping the dash.
- evidence: read
- severity: medium
- size: function
- cause: escaped comma treated as separator
- confidence: sure

## A class statement with multiple classes applies none of them
- where: packages/diagram-formats/src/mermaid/common/styles.ts:175 (StyleSheet.statement)
- scenario: With styles defined for red and thick, import ER with `class Customer red,thick`. The lookup uses one class name `red,thick` and loses both styles.
- evidence: read
- severity: medium
- size: line
- cause: class list stored as one lookup key
- confidence: sure

## A YAML title includes its inline comment in the page name
- where: packages/diagram-formats/src/mermaid/common/header.ts:23 (frontTitle)
- scenario: Front matter containing `title: "Order history" # internal` imports the quotes and comment as part of the name. The YAML scalar is just Order history.
- evidence: read
- severity: medium
- size: function
- cause: quote detection requires the closing quote at end of line
- confidence: sure

## An escaped quote lets a brace inside metadata terminate the block
- where: packages/diagram-formats/src/mermaid/common/meta.ts:26 (metaEnd)
- scenario: A flowchart node with metadata `label: "Status \"pending\" } review"` needs escape-aware scanning. In particular, with `label: "Status \"} pending"` the escaped quote exits quote mode and the next brace closes the metadata prematurely.
- evidence: read
- severity: medium
- size: function
- cause: quote scanning and pair parsing ignore double-quoted escapes
- confidence: sure

## A literal digit-bearing HTML entity changes on Mermaid export and reimport
- where: packages/diagram-formats/src/mermaid/common/text.ts:107 (mermaidEscaped)
- scenario: A literal label `&sup2;` is written unchanged and then reimports as ². The export guard only matches letters in named entities while the decoder also accepts digits.
- evidence: read
- severity: low
- size: line
- cause: encoder and decoder disagree about entity names
- confidence: sure

## A JSON escape leaks into the configured Git graph branch name
- where: packages/diagram-formats/src/mermaid/common/setting.ts:36 (settingOf)
- scenario: Set `gitGraph.mainBranchName` to `"release\u002Fmain"` in a JSON init directive. The branch name uses the literal escape rather than the decoded slash. The parsed directive can still qualify as fully consumed, suppressing the warning.
- evidence: read
- severity: low
- size: function
- cause: raw regex capture bypasses JSON string decoding
- confidence: sure

## Quoted entity names with spaces fail ER import
- where: packages/diagram-formats/src/mermaid/er/parse.ts:33 (parseErDiagram)
- scenario: Import `"Sales Order" ||--|{ "Order Line" : contains` under erDiagram. The relationship matcher and entity matcher both require unquoted word/hyphen identifiers, so the reader throws on the relationship.
- evidence: read
- severity: medium
- size: function
- cause: entity grammar omits the quoted identifier form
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
