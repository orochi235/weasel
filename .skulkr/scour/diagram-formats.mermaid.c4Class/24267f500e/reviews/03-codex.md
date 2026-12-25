## C4 drops named values for fields it already represents
- where: packages/diagram-formats/src/mermaid/c4/read.ts:68 (C4Reader.walk)
- scenario: `Container(api, "API", $techn="Go", $descr="Handles orders")` imports without technology or description. The parser collects both named values, and the equivalent positional call produces both rows.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/c4/read.ts
- size: function
- cause: supported fields are read only from positional arguments
- confidence: sure

## A bracketed boundary title changes the boundary macro on round-trip
- where: packages/diagram-formats/src/mermaid/c4/write.ts:66 (C4Writer.boundary)
- scenario: Import a generic `Boundary(shop, "Shop [system]")` with child elements. Export interprets the title suffix as a type and writes `System_Boundary(shop, "Shop")`. The bracketed title belongs to a generic boundary and should survive export without changing its kind.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/c4/read.ts, packages/diagram-formats/src/mermaid/c4/write.ts
- size: design
- cause: boundary kind and literal title share one ambiguous label
- confidence: sure

## C4 silently drops a rectangular outline when the stereotype requires a different shape
- where: packages/diagram-formats/src/mermaid/c4/write.ts:50 (C4Writer.element)
- scenario: A system database is imported and its outline is changed to `rect`. Export emits `SystemDb` and the cylinder returns on reimport. The allowlist suppresses the outline-loss warning even though the emitted macro cannot draw the chosen rectangle.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/c4/write.ts
- size: line
- cause: unconditional outline exemptions ignore the resolved kind
- confidence: sure

## A compact aggregation relationship creates an extra class
- where: packages/diagram-formats/src/mermaid/class/parse.ts:37 (RELATION)
- scenario: With classes `Order` and `Item`, `Ordero--Item` is parsed as a headless line from a new class named `Ordero`. The trailing `o` is the aggregation token and should produce a hollow diamond on the Order end.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/class/parse.ts
- size: function
- cause: greedy source identifier swallows the aggregation head
- confidence: sure

## Generics on implicit classes disappear
- where: packages/diagram-formats/src/mermaid/class/parse.ts:35 (RELATION)
- scenario: `Repository~User~ --> Store` creates the implicit Repository class, but its name row loses `<User>`. Adding a separate declaration with exactly the same generic preserves it.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/class/read.ts
- size: function
- cause: the relation grammar consumes generic text without retaining it
- confidence: sure

## Namespace-local members can create classes outside their namespace
- where: packages/diagram-formats/src/mermaid/class/read.ts:63 (ClassReader.walk)
- scenario: A namespace containing `Order : +total()` creates an implicit Order class at the root, while a block declaration of the same class and method in that namespace puts it inside the namespace.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/class/read.ts
- size: line
- cause: member statements omit the current namespace when creating a class
- confidence: sure

## Encoding a note silently replaces connector semantics
- where: packages/diagram-formats/src/mermaid/class/write.ts:81 (ClassWriter.constructor)
- scenario: An edge from a class to its note carrying a label or an arrow is consumed as a note attachment without warning. Reading it back produces an unlabeled dashed connector from the note to the class without an arrow. The class coverage table marks the label, dash and markers as kept, and the writer skips the relation path that could report their loss.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/class/write.ts, packages/diagram-formats/src/mermaid/class/coverage.ts
- size: function
- cause: the note attachment path bypasses relation-level loss checks
- confidence: sure

## Explicit down direction disappears on class round-trip
- where: packages/diagram-formats/src/mermaid/class/write.ts:168 (writeClassDiagram)
- scenario: Import `direction TB`, export the resulting page and import it again. The first page has `direction: 'down'` and the second has no direction, despite coverage promising to retain it.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/class/write.ts
- size: line
- cause: writer elides an explicit default that reader leaves unset
- confidence: sure

## Positioned nodes lose explicit dimensions without a size warning
- where: packages/diagram-formats/src/mermaid/common/coverage.ts:37 (mermaidNode)
- scenario: Export a positioned class box with a short title and an explicit width of 400. The class text discards both the position and width. Only the position loss is reported, although the explicit width is independent of where the box was placed.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/common/coverage.ts
- size: line
- cause: a position suppresses warnings for both explicit dimensions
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
