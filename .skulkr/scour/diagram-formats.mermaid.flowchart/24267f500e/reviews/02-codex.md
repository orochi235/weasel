## Statement keywords swallow outgoing links from nodes with the same ID
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:175 (word)
- scenario: In `flowchart TD; style --> A`, the lexer emits a keyword and raw rest, so the reader imports a style statement and loses the edge and both nodes. The compact `style-->A` imports the edge.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/flowchart/parse.ts
- size: function
- cause: keyword recognition based on whitespace alone
- confidence: sure

## A labeled link can consume its closing arrow from the next line
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:48 (linkText)
- scenario: With `A -- check  ` followed by a newline and `--> B`, the scan finds the closer starting at the spaces before the newline. The lexer accepts a closer beyond its stated line boundary and reports subsequent token lines one line early.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closer patterns consume newlines without updating line state
- confidence: sure

## Tabs around quoted labels cause rejections or become part of the label
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:214 (delimited)
- scenario: `A["Ready"\t]` throws where a space before the bracket succeeds. A tab before the opening quote instead takes the unquoted branch, retaining quotes in the imported label. The same code handles pipe labels and applies a space-only skip in closeAt.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inconsistent horizontal whitespace handling
- confidence: sure

## Combining marks in ordinary Unicode identifiers stop tokenization
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:46 (word)
- scenario: `café --> B` with a decomposed acute accent, as can occur in pasted text, reads `cafe` then throws on the accent. The precomposed spelling imports successfully.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: identifier continuation excludes combining marks
- confidence: sure

## Subgraph title brackets do not protect semicolons from statement splitting
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:186 (statementEnd)
- scenario: `subgraph g [Review#59; approve]` should create container g with the title “Review; approve”. The rest scanner splits at the entity's semicolon, and the remaining closing bracket causes lexing to fail.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: statement scanner tracks quotes only
- confidence: sure

## A missing header direction can hide an invalid statement on the header line
- where: packages/diagram-formats/src/mermaid/flowchart/parse.ts:100 (parseFlowchart)
- scenario: `flowchart TD A --> B` is parsed as a chart with direction `TD A --> B` and no statements. The reader produces an empty page with a direction warning. The parser should diagnose the malformed header instead of absorbing the edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked header rest
- confidence: sure

## Carriage-return input gets inconsistent line numbers at EOF
- where: packages/diagram-formats/src/mermaid/flowchart/parse.ts:88 (parseFlowchart)
- scenario: `flowchart TD\rA -->` fails while reading the missing target at EOF. The lexer accepts the carriage return as a line break, but the parser reports line 1 instead of line 2.
- evidence: read
- severity: low
- fix:
- size: line
- cause: EOF line count skips carriage-return line breaks
- confidence: sure

## Nested subgraphs with a repeated title are merged and lose their hierarchy
- where: packages/diagram-formats/src/mermaid/flowchart/parse.ts:142 (keywordStmt)
- scenario: Two nested title-only declarations `subgraph "Review"`, one with A and the other with B, both get ID Review. Membership keeps the first cluster opening and both bodies walk with that ID, so the inner container disappears and its nodes become direct members of the outer one.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/flowchart/read.ts
- size: design
- cause: display titles double as implicit container IDs
- confidence: sure

## Edge metadata detection drops an actual endpoint when its ID matches a named edge
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:71 (mention)
- scenario: After `A e1@--> B`, a chain `e1@{ label: "Retry" } --> C` warns about dropped edge metadata and skips creating the node e1. The chain then adds an edge whose source has no node or container. The endpoint needs to be resolved as a node or the conflicting use needs a diagnostic that prevents the dangling edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge metadata detection ignores chain position
- confidence: sure

## A node and subgraph with the same ID leak inline classes to each other
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:91 (mention)
- scenario: Declare `subgraph A` containing B, then `A[Retry]:::alert --> B` outside it with `classDef alert fill:red`. The explicit Retry node and its namesake container both get the alert fill. The inline class belongs only to the shaped node.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: style assignments use the source ID for both distinct items
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/flowchart/lex.ts
packages/diagram-formats/src/mermaid/flowchart/parse.ts
packages/diagram-formats/src/mermaid/flowchart/read.ts

<!-- done: 10 findings, files read: 3 -->
