## A quoted Markdown label cannot span multiple lines
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:248 (closeAt)
- scenario: Put an actual newline between the first and second lines of a Mermaid Markdown string inside A["`First line … second line`"]. The lexer reports an unclosed shape even with both closing delimiters present. The two lines should import as one node label.
- evidence: read
- severity: medium
- size: function
- cause: shape scanning and quoted-text consumption both require same-line closure
- confidence: sure

## An unterminated edge label can consume the next edge
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:48 (CLOSERS)
- scenario: In a flowchart with lines `A -- incomplete` and `--> B`, linkText tests the closer at the newline's index only if it starts earlier. Add one trailing space to the first line and the closer's whitespace match spans the newline, producing an edge with label "incomplete" and leaving the lexer on the wrong line. The malformed first line should be rejected regardless of trailing spaces.
- evidence: read
- severity: low
- size: line
- cause: closing-link whitespace can consume a newline
- confidence: sure

## Decomposed Unicode node IDs fail to import
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:46 (WORD)
- scenario: Use `Cafe\u0301 --> B` with a combining acute accent after e. The lexer reads Cafe then throws on the accent, although the precomposed Café ID imports. The combining mark should remain part of the ID.
- evidence: read
- severity: medium
- size: line
- cause: identifier continuation excludes combining marks
- confidence: sure

## Keyword-named nodes are consumed as directives when the edge has spaces
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:175 (word)
- scenario: Import `style --> B` below the header. It becomes a style statement and silently loses the edge, whereas `style-->B` becomes an edge. The spacing should not change which nodes are connected.
- evidence: read
- severity: medium
- size: function
- cause: whitespace alone disambiguates statement keywords
- confidence: sure

## Extra brackets in unquoted subgraph titles silently change the subgraph ID
- where: packages/diagram-formats/src/mermaid/flowchart/parse.ts:61 (SUBGRAPH)
- scenario: Import `subgraph S [See [draft]]` with a body and a later `S --> B`. The title has an extra closing bracket, so the fallback makes the whole declaration the subgraph ID. The edge silently creates a separate S node. A malformed explicit title should produce a line error.
- evidence: read
- severity: low
- size: function
- cause: unconditional bare-title fallback after explicit syntax fails
- confidence: sure

## A plain edge reference to a renamed subgraph points at its namesake node
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:155 (walk)
- scenario: Define subgraph S containing A, then declare `S[Separate node] --> B` and `S --> C`. mention treats the plain reference as a subgraph, and the reader gives the container a fresh ID, but the second edge still uses the raw S ID and lands on the node.
- evidence: read
- severity: medium
- size: design
- cause: endpoint resolution discards the node versus subgraph distinction before renaming containers
- confidence: sure

## An opening quote in an edge label does not require a closing quote
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:292 (linkText)
- scenario: Import a line containing `A -- "Review --> B`. The lexer falls back to its unquoted scan and imports an edge with the literal label `"Review`. It should report an unterminated quote on that line.
- evidence: read
- severity: low
- size: line
- cause: a failed quoted-label scan falls through to the unquoted scan
- confidence: sure

## A linkStyle index that matches no link is silently ignored
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:238 (readFlowchart)
- scenario: After deleting one of two edges, leave `linkStyle 1 stroke:red` in the source. The reader collects and validates the color but applies it to nothing and emits no warning. The stale index should be reported so the caller can locate the lost formatting.
- evidence: read
- severity: low
- size: function
- cause: style indexes are validated for syntax but never checked against the total link count
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/flowchart/lex.ts
packages/diagram-formats/src/mermaid/flowchart/parse.ts
packages/diagram-formats/src/mermaid/flowchart/read.ts

<!-- done: 8 findings, files read: 3 -->
