## C4 styling macros silently discard positional colors
- where: packages/diagram-formats/src/mermaid/c4/read.ts:125 (elementStyle and relStyle)
- scenario: After declaring a system a, `UpdateElementStyle(a, "red")` leaves its fill unchanged and emits no warning. After declaring a relationship, `UpdateRelStyle(a, b, "red", "blue")` likewise loses the text and line colors. The same colors supplied by name are applied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: color lookups ignore positional arguments
- confidence: sure

## Compact aggregation loses the diamond and changes the class ID
- where: packages/diagram-formats/src/mermaid/class/parse.ts:37 (RELATION)
- scenario: With classes Wheel and Car, `Wheel--oCar` creates an unmarked edge to an extra class named oCar, while `Wheel --o Car` creates a hollow diamond on Car. Compact `Car o--Wheel` works, so compact syntax also behaves differently by end.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the right aggregation token rejects an adjacent identifier
- confidence: sure

## Implicit classes lose their enclosing namespace
- where: packages/diagram-formats/src/mermaid/class/read.ts:64 (walk)
- scenario: A namespace Models whose body contains `Customer : +name` creates Customer at the page root. A class declaration in the same body places Customer inside Models. An implicit class created by a relation inside the namespace also loses that scope.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: implicit declarations omit the current namespace when calling draft
- confidence: sure

## Class export drops an explicit top-to-bottom direction
- where: packages/diagram-formats/src/mermaid/class/write.ts:168 (writeClassDiagram)
- scenario: Import `classDiagram` with `direction TB`, export, and import again. The first page has direction down and the second has no direction, although class coverage says direction is kept. The other explicit directions survive the same round trip.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explicit down direction is treated as absent
- confidence: sure

## Nested generics break when the inner type starts with a non-ASCII letter
- where: packages/diagram-formats/src/mermaid/class/read.ts:28 (angled)
- scenario: `class Index~List~客户~~` should display Index<List<客户>>. The tilde before 客 is treated as a closing bracket, producing Index<List>客户>>. The declaration parser already accepts the characters.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/class/write.ts
- size: function
- cause: tilde direction uses an ASCII word-character test
- confidence: sure

## A multiline stereotype row takes the class name's place
- where: packages/diagram-formats/src/mermaid/class/write.ts:37 (classParts)
- scenario: Export a class whose heading rows are a label containing `<<service\ninternal>>` with an actual newline, followed by the label Customer. The first row becomes the display name and Customer becomes an attribute. With a single-line stereotype the same rows produce an annotation and the display name Customer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: heading stereotype recognition excludes line breaks
- confidence: sure

## Positioned shapes suppress warnings for discarded custom sizes
- where: packages/diagram-formats/src/mermaid/common/coverage.ts:38 (mermaidNode)
- scenario: Export a positioned class node with an explicit width of 240 and a short name. The writer discards both the position and width, and the reimported box is sized automatically. Only position loss is reported. Removing the position from that same input makes the size warning appear even though the exported width is lost either way.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the size exception equates relayout with preservation of explicit minimum size
- confidence: sure

## A note's sole connector silently loses its labels
- where: packages/diagram-formats/src/mermaid/class/write.ts:82 (ClassWriter constructor)
- scenario: Export a class and a note joined by one edge with a label such as "applies to" or an end label. The writer encodes the join as a note-for statement and skips relation emission. The imported connector has neither label, and the coverage table classifies both fields as kept so no warning reports their loss.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: note attachment selection bypasses relation label handling
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/c4/kinds.ts
packages/diagram-formats/src/mermaid/c4/parse.ts
packages/diagram-formats/src/mermaid/c4/read.ts
packages/diagram-formats/src/mermaid/c4/write.ts
packages/diagram-formats/src/mermaid/class/coverage.ts
packages/diagram-formats/src/mermaid/class/parse.ts
packages/diagram-formats/src/mermaid/class/read.ts
packages/diagram-formats/src/mermaid/class/write.ts
packages/diagram-formats/src/mermaid/common/coverage.ts
<!-- done: 8 findings, files read: 9 -->
