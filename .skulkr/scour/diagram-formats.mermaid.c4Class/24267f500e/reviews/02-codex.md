## C4 export can change a bracket-only relationship label into technology
- where: packages/diagram-formats/src/mermaid/c4/write.ts:92 (C4Writer.rel)
- scenario: Import Rel(a, b, "[pending]") and export the page. The writer emits an empty relationship label and puts "pending" in the technology argument, changing the meaning in Mermaid.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/c4/read.ts
- size: design
- cause: label and technology share an ambiguous flattened string
- confidence: sure

## C4 boundary export interprets ordinary bracketed titles as types
- where: packages/diagram-formats/src/mermaid/c4/write.ts:66 (C4Writer.boundary)
- scenario: Import Boundary(a, "Payments [system]") with a body. The generic boundary comes back as System_Boundary(a, "Payments"), changing the macro and title.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/c4/read.ts
- size: design
- cause: boundary title and type share an ambiguous flattened string
- confidence: sure

## Compact class aggregation changes the source class ID
- where: packages/diagram-formats/src/mermaid/class/parse.ts:37 (ClassParser.stmt)
- scenario: With classes Order and Item declared, Ordero--Item is read as an unmarked connector from a new Ordero class. The greedy source ID consumes the aggregation token o before the optional source head can match it.
- evidence: read
- severity: medium
- size: function
- cause: source identifier takes precedence over an adjacent aggregation token
- confidence: sure

## Class members declared inside namespaces can escape to the root
- where: packages/diagram-formats/src/mermaid/class/read.ts:62 (ClassReader.walk)
- scenario: Put A : +run() within namespace Tools without a separate class A declaration. The member creates A at the root even though the surrounding namespace is available and a class block in that same position would place A inside Tools.
- evidence: read
- severity: medium
- size: function
- cause: implicit class declarations discard the current namespace
- confidence: sure

## A class note connector can lose its edge label without warning
- where: packages/diagram-formats/src/mermaid/class/write.ts:82 (ClassWriter.constructor)
- scenario: Export a note with one connector to a class whose edge label is "review before release". The connector becomes a note for statement, its label disappears, and class coverage marks that label as kept.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/class/coverage.ts
- size: function
- cause: note connector conversion bypasses relation field handling
- confidence: sure

## Collapsed class notes lose their hidden text on export
- where: packages/diagram-formats/src/mermaid/class/write.ts:146 (ClassWriter.noteLines)
- scenario: Export a note with a header and body rows while it is collapsed. Class coverage says collapsed shapes are written open, but noteLines calls nodeLines, which takes only the visible header. Reimporting the note cannot recover its body.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/class/coverage.ts
- size: function
- cause: note export flattens drawn rows while class export uses all rows
- confidence: sure

## Class relation references reject generic arguments containing spaces
- where: packages/diagram-formats/src/mermaid/class/parse.ts:35 (ClassParser.stmt)
- scenario: Declare class Items~List of Item~ and then use Items~List of Item~ --> Owner. The class declaration accepts the generic, but the relation fails to parse because its separate ID expression forbids spaces inside the generic suffix.
- evidence: read
- severity: low
- size: function
- cause: declaration and reference use different generic grammars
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

<!-- done: 7 findings, files read: 9 -->
