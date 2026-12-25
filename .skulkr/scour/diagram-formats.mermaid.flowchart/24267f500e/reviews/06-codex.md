## Multiline Markdown node and edge labels fail to import
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:211 (delimited)
- scenario: Paste a node label such as A["`First line followed by a literal newline and then Second line`"], with the newline inside the backticks and quotes. Shape lookahead rejects the closer on the next line. The same Markdown string in a pipe-delimited edge label is rejected by delimited. Both should reach textLines with the line break intact.
- evidence: read
- severity: medium
- size: function
- cause: quoted labels constrained to one source line
- confidence: sure

## A labeled link can take its closing arrow from the next statement
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:292 (linkText)
- scenario: In a chart with the consecutive lines `A -- unfinished ` and `  --> B`, the trailing space on the first line lets the closer's whitespace pattern cross the newline. The lexer accepts the incomplete first statement and assigns B the preceding line number. The incomplete link should raise an error on its opening line.
- evidence: read
- severity: low
- size: line
- cause: closing regex consumes newline as whitespace
- confidence: sure

## Node IDs with combining marks fail even in common languages
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:46 (MermaidLexer.word)
- scenario: Use the Hindi word `नाम` as a node ID in `नाम --> B`. The vowel mark ends the word token and the lexer throws on it instead of consuming the full Unicode name. Decomposed Latin accents fail in the same way.
- evidence: read
- severity: medium
- size: line
- cause: word continuation excludes Unicode marks
- confidence: sure

## EOF diagnostics report the first line for CR-only input
- where: packages/diagram-formats/src/mermaid/flowchart/parse.ts:88 (parseFlowchart)
- scenario: Import `flowchart LR\rA --> B\rB -->` using carriage returns as line endings. The lexer recognizes all three lines, but the parser reports the missing destination at EOF on line 1 instead of line 3.
- evidence: read
- severity: low
- size: line
- cause: lexer and parser count different line endings
- confidence: sure

## Escaped commas in a link dash pattern lose the later lengths
- where: packages/diagram-formats/src/mermaid/flowchart/parse.ts:77 (statementOf)
- scenario: Import `A --> B` with `linkStyle 0 stroke-dasharray: 5\,3`. Mermaid uses the escaped comma to keep the lengths in a single CSS value. The shared property splitter cuts at the comma, leaving a backslash on the first length and treating the second length as another property. The edge loses the requested dash pattern.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/styles.ts
- size: function
- cause: property splitter ignores comma escapes
- confidence: sure

## Class styling on named edges is silently lost
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:238 (readFlowchart)
- scenario: Import `A e1@--> B` with `classDef urgent stroke:#f00,stroke-width:4px` and `class e1 urgent`. The class assignment is stored, but edge conversion only reads linkStyle rules and never consults the assigned class. The edge loses its red stroke and width without a warning.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/styles.ts
- size: function
- cause: edge colors bypass class styles
- confidence: sure

## Link style for a nonexistent index disappears silently
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:176 (MermaidReader.walk)
- scenario: With just one edge A to B, import `linkStyle 1 stroke:#f00`, a common one-based indexing mistake. The property passes the style check and the index is never read. The user receives a successful import with the ordinary edge color and no diagnostic for the unmatched index.
- evidence: read
- severity: low
- size: function
- cause: link style indexes never checked against link count
- confidence: sure

## Files read
packages/diagram-formats/src/mermaid/flowchart/lex.ts
packages/diagram-formats/src/mermaid/flowchart/parse.ts
packages/diagram-formats/src/mermaid/flowchart/read.ts
<!-- done: 7 findings, files read: 3 -->
