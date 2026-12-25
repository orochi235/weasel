## Front matter title includes its YAML comment
- where: packages/diagram-formats/src/mermaid/common/header.ts:33 (frontMatter)
- scenario: A Mermaid file starting with YAML front matter containing `title: "Order processing" # internal name` imports the quotes and comment into the page name. The name should be Order processing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: title matching consumes the whole line before parsing the scalar
- confidence: sure

## Chart settings are applied from unrelated configuration sections
- where: packages/diagram-formats/src/mermaid/common/setting.ts:31 (settingOf)
- scenario: A GitGraph with an init directive containing `{"themeVariables":{"mainBranchName":"release"}}` renames its initial branch to release despite having no gitGraph setting. The front matter path likewise accepts the key under any section, including when a real gitGraph setting appears later.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: setting selection searches text without checking section ancestry
- confidence: sure

## Quoted GitGraph branch names are truncated at escaped quotes in directives
- where: packages/diagram-formats/src/mermaid/common/setting.ts:36 (settingOf)
- scenario: An init directive with `"gitGraph":{"mainBranchName":"release\"candidate"}` should create a branch named `release"candidate`. The regex takes the escaped quote as the end of the value and sets the branch name to `release\`. The later JSON parse suppresses the dropped-settings warning because it successfully reads the complete setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: setting extraction and warning suppression parse directives differently
- confidence: sure

## Metadata strings break at escaped quotes
- where: packages/diagram-formats/src/mermaid/common/meta.ts:21 (metaEnd)
- scenario: A flowchart node with `A@{ label: "Click \"Save}\" to continue" }` has a closing brace inside its quoted label. Scanning stops there after mistaking the escaped quote for the end of the value. The pair parser also fails to parse quoted strings with escaped quotes and commas as one value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both metadata scanners treat escaped quotes as string delimiters
- confidence: sure

## CSS dash arrays lose entries written with Mermaid's escaped comma
- where: packages/diagram-formats/src/mermaid/common/styles.ts:17 (splitTop)
- scenario: `classDef dashed stroke-dasharray:5\,3,stroke:red` splits the dash value into `5\` and a bogus style property `3`. The imported node drops its dash instead of drawing 5 and 3.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: property splitting handles parenthesis depth but ignores escaped commas
- confidence: sure

## Mermaid export changes literal numeric entity references into different text
- where: packages/diagram-formats/src/mermaid/common/text.ts:106 (mermaidEscaped)
- scenario: A flowchart label literally containing `&#169;` exports as `&#35;169;` because hash escaping runs first. The reader decodes `&#35;` to a hash and returns `#169;`, losing the ampersand.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hash escaping turns an unescaped ampersand into part of a generated entity
- confidence: sure

## ER import rejects the documented single-line attribute block
- where: packages/diagram-formats/src/mermaid/er/parse.ts:34 (parseErDiagram)
- scenario: The package README documents `A { type name PK, FK "comment" }`. On an entity line under `erDiagram`, this throws because the entity regex only permits an opening brace or an empty block.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: attribute parsing is only entered for lines following an opening brace
- confidence: sure

## ER import rejects quoted entity names containing spaces
- where: packages/diagram-formats/src/mermaid/er/parse.ts:33 (parseErDiagram)
- scenario: An ER diagram with `"Sales Order" ||--o{ "Line Item" : contains` throws on the relationship. A declaration such as `"Sales Order"` fails the entity parser too. Both uses should resolve the same named entity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both grammar rules accept only bare ASCII word and hyphen identifiers
- confidence: sure

## ER coverage promises separate header fields that export merges
- where: packages/diagram-formats/src/mermaid/er/coverage.ts:11 (ER_COVERAGE)
- scenario: A node with a header whose text is Customer and whose aside is CRM exports their concatenation as the entity name and imports a single label row with text Customer CRM. Coverage marks both fields kept so the loss of structure is silent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: header coverage treats flattening into one label as preservation
- confidence: sure

## Flowchart coverage silently loses page-wide edge width
- where: packages/diagram-formats/src/mermaid/flowchart/coverage.ts:21 (FLOWCHART_COVERAGE)
- scenario: A page with a default edge width of 2 px and edges inheriting it receives no width declaration. Its edges use the same operator as 1 px edges, and the default linkStyle has only stroke and label colors. The reader cannot recover 2 px, despite coverage declaring width kept.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/flowchart/write.ts
- size: line
- cause: default link style omits width while per-edge overrides omit inherited values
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

<!-- done: 10 findings, files read: 13 -->
