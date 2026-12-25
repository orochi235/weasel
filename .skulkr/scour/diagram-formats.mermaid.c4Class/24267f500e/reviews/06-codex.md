## C4 silently drops positional style arguments
- where: packages/diagram-formats/src/mermaid/c4/read.ts:126 (elementStyle)
- scenario: After declaring `Person(user, "User")`, write `UpdateElementStyle(user, "white", "red", "black")`. The three positional colors never reach the node and no loss warning is issued. The relationship style path likewise ignores all positionals after its two IDs, including supported text and line colors.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: style readers extract colors exclusively from named arguments
- confidence: sure

## C4 drops supported content supplied through named optional arguments
- where: packages/diagram-formats/src/mermaid/c4/read.ts:68 (walk)
- scenario: `Person(user, "User", $descr="Manages billing")` produces a name and stereotype but no description, while passing the same description positionally produces a description row. Likewise `Rel(user, billing, "Uses", $techn="HTTPS")` drops HTTPS even though the same technology in the positional slot is preserved.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: content readers use only positional slots and warn generically for every named argument
- confidence: sure

## Compact left aggregation is read as part of the class ID
- where: packages/diagram-formats/src/mermaid/class/parse.ts:37 (RELATION)
- scenario: `Libraryo--Book` is parsed as a bare connector from a class named `Libraryo` to `Book`. The compact left aggregation syntax should connect `Library` to `Book` with a hollow diamond at the Library end.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: greedy source ID consumes the left aggregation token
- confidence: sure

## Member-only declarations inside a namespace lose membership
- where: packages/diagram-formats/src/mermaid/class/read.ts:64 (walk)
- scenario: A `namespace Shop {` block containing `Order : +submit()` creates Order with its method at page root, while the same member inside an explicit class block puts Order inside Shop. The standalone annotation path also discards the enclosing namespace.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: implicit declarations default to root membership
- confidence: sure

## Class export omits an explicitly selected top-to-bottom direction
- where: packages/diagram-formats/src/mermaid/class/write.ts:168 (writeClassDiagram)
- scenario: Import a class diagram with `direction TB`, export it, and import the result. The first page has `direction: 'down'` and the second has no direction. The export claims to keep direction and preserves the other three choices. Omitting TB relies on the renderer's default and loses the explicit choice for callers supplying their own default layout.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: writer elides an explicit default that the reader does not restore
- confidence: sure

## Note attachments silently discard connector labels and end markers
- where: packages/diagram-formats/src/mermaid/class/write.ts:171 (writeClassDiagram)
- scenario: Export a note with one connector to a class, labeled "Review before release" and with an arrowhead. The edge is removed from relation output and encoded only as `note for Class`. Import recreates a dashed, headless, unlabeled connector, and export reports no loss for the label or arrowhead. The ordinary relation path accounts for these fields.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/class/coverage.ts
- size: function
- cause: ordinary connector coverage is applied before note attachments take a separate output path
- confidence: sure

## Explicit node dimensions disappear under a position-only warning
- where: packages/diagram-formats/src/mermaid/common/coverage.ts:38 (mermaidNode)
- scenario: Export a class at a fixed position with a 400-unit minimum width and a short title. The output discards the coordinate and the minimum width, but coverage suppresses the size warning solely because the position was set. The position warning says the page is laid out again. It does not identify loss of a sizing constraint that would also matter after layout. The same node with no coordinate produces the size warning.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: a coordinate suppresses coverage of independent size fields
- confidence: sure

## C4 rejects wrapped macro calls
- where: packages/diagram-formats/src/mermaid/c4/parse.ts:66 (block)
- scenario: Format a long C4 element over two lines, with `Container(api, "API",` on one line and `"Node.js", "Handles requests")` on the next. The importer throws at the first line although the same macro and arguments on one line import successfully. The macro regexp's dot-all flag cannot help because it only receives the first statement line.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: calls are matched independently against physical lines
- confidence: likely

## C4 export can reinterpret literal boundary title suffixes as boundary kinds
- where: packages/diagram-formats/src/mermaid/c4/write.ts:66 (boundary)
- scenario: Import `Boundary(ops, "Operations [system]") {` with one person inside. It is a generic boundary titled "Operations [system]". Export changes it to `System_Boundary(ops, "Operations")`, assigning system-boundary semantics based solely on title text. An explicitly typed boundary can produce the same stored label, so the writer has no way to distinguish them.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/c4/read.ts
- size: design
- cause: boundary kind is encoded in display text without disambiguation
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

<!-- done: 9 findings, files read: 9 -->
