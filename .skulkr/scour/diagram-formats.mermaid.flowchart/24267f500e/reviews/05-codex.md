## Longer labeled dotted links close at the last dot and leak earlier dots into the label
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:294 (linkText)
- scenario: `A -. retry ..-> B` scans past the first dot of the extended closing connector and stores the label as `retry .` → extending the connector should leave the label as `retry`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dotted closer matches exactly one dot
- confidence: sure

## Keyword statements consume directives that the lexer otherwise counts
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:176 (word)
- scenario: `flowchart LR %%{init: {}}%%` gives the parser a direction of `LR %%{INIT: {}}%%` and zero directives → the direction and the directive should reach the same lexer paths as when separated by a newline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw keyword scan bypasses directive recognition
- confidence: sure

## Tabs before quoted shape text cause the apparent closer inside the label to close the shape
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:251 (closeAt)
- scenario: A tab between the opening bracket and the quoted text in `A[	"results [draft]"]` makes the first closing bracket terminate the shape and the remaining quote fail lexing → the tab should behave like a space and the node should have the full label `results [draft]`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: delimiter scanning skips spaces only in both closeAt and delimited
- confidence: sure

## Multiline Markdown labels abort import
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:219 (delimited)
- scenario: A flowchart node written with Mermaid Markdown-string delimiters (double quote and backtick inside square brackets) and an actual newline between two lines of text fails to import → both lines should reach the node label. For bracket labels, closeAt also rejects a closer on a later line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label scanning treats every newline as an unterminated label
- confidence: sure

## An incomplete labeled link can consume the next statement's arrow
- where: packages/diagram-formats/src/mermaid/flowchart/lex.ts:301 (linkText)
- scenario: `A -- pending; C --> D` returns one edge from A to D labeled `pending; C` → the semicolon ends the incomplete first statement, which should receive a syntax error.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unquoted link labels scan across statement separators
- confidence: sure

## Incomplete diagrams with CR-only line endings report EOF on line one
- where: packages/diagram-formats/src/mermaid/flowchart/parse.ts:88 (parseFlowchart)
- scenario: `parseFlowchart('flowchart TD\rA -->')` reports the missing node on line 1 → the arrow and EOF are on line 2, as they are after the lexer's newline normalization.
- evidence: read
- severity: low
- fix:
- size: line
- cause: EOF line count uses the unnormalized input
- confidence: sure

## Later node metadata blocks discard earlier fields on the same mention
- where: packages/diagram-formats/src/mermaid/flowchart/parse.ts:162 (nodeRef)
- scenario: `A@{ shape: diamond }@{ label: "Check" }` is accepted but imports a rectangle labeled Check → the same two fields in separate mentions produce a diamond labeled Check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: each metadata token replaces the accumulated record
- confidence: sure

## A node that shares an edge ID can disappear when it has metadata on its endpoint
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:71 (mention)
- scenario: After `A e1@--> B`, importing `e1@{ shape: diamond, label: "Check" } --> C` creates the edge from e1 to C with no e1 node → the endpoint should create the same node as `e1 --> C`, with its supplied outline and label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: metadata on an endpoint is classified as an edge metadata statement
- confidence: sure

## Classes applied to a named edge lose their supported stroke properties without a warning
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:239 (readFlowchart)
- scenario: `A e1@--> B` followed by `classDef hot stroke:#ff0000,stroke-width:4px` and `class e1 hot` leaves the edge at its default color and width → the supported edge properties should be applied as they are with `linkStyle 0`, or the loss should be reported.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/styles.ts
- size: function
- cause: edge style resolution consults positional styles only
- confidence: sure

## Renaming a colliding subgraph leaves its bare link references attached to the node
- where: packages/diagram-formats/src/mermaid/flowchart/read.ts:155 (walk)
- scenario: A subgraph `g [Group]` with member A, a shaped node `g[Gate]`, and `B --> g` produce a container with a fresh ID, but the link targets Gate. The reader classifies a bare g as a reference to the subgraph in mention, so that endpoint should resolve to the container's fresh ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: container ID remapping updates membership but bypasses endpoints
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/flowchart/lex.ts
packages/diagram-formats/src/mermaid/flowchart/parse.ts
packages/diagram-formats/src/mermaid/flowchart/read.ts

<!-- done: 10 findings, files read: 3 -->
