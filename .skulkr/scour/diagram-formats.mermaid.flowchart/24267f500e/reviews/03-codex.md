## A malformed inline edge can consume the next statement
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:48 (MermaidLexer.linkText)
- scenario: Put `A -- unfinished ` with a trailing space on one line and `--> B` on the next. At the trailing space, the closer's whitespace match crosses the newline, producing an edge even though the first line has no closer on its own line.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closer whitespace includes line breaks
- confidence: sure

## Combining marks break unquoted node IDs
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:46 (MermaidLexer.word)
- scenario: `भारत --> नेपाल` under a flowchart header throws at the vowel sign in the first ID. The word pattern accepts letters and numbers but stops at the marks required to spell ordinary Hindi words.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Unicode identifier continuation excludes marks
- confidence: sure

## Multiline Markdown labels prevent the whole chart from importing
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:238 (MermaidLexer.shape)
- scenario: Put a Markdown label with Mermaid's double-quote and backtick delimiters in `A[...]`, with one bullet per source line. The closing bracket is on a later line, so the shape scan reports an unclosed shape instead of importing the node with its multiline label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shape and quote scanning bounded by a physical line
- confidence: sure

## A link-style dash list with escaped commas loses the dash override
- where: packages/diagram-formats/src/mermaid/flowchart/parse.ts:76 (statementOf)
- scenario: With `A --> B` and `linkStyle 0 stroke-dasharray:5\,3`, the escaped comma separates dash lengths. The property splitter treats it as a property boundary and leaves a backslash on the first length, so neither length reaches the imported edge.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/styles.ts
- size: function
- cause: escaped delimiters treated as property separators
- confidence: sure

## Classes assigned to named edges have no effect
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:238 (readFlowchart)
- scenario: Define `A e1@--> B`, `classDef emphasis stroke:#f00,stroke-width:3px`, and `class e1 emphasis`. The class assignment is stored, but the edge's style is computed exclusively from linkStyle and arrow syntax. The imported edge loses its red stroke and width without a warning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge color resolution ignores named styles
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/flowchart/lex.ts
packages/diagram-formats/src/mermaid/flowchart/parse.ts
packages/diagram-formats/src/mermaid/flowchart/read.ts

<!-- done: 5 findings, files read: 3 -->
