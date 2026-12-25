## Explicit empty C4 element names become aliases
- where: packages/diagram-formats/src/mermaid/c4/read.ts:72 (C4Reader.walk)
- scenario: A label-free box exported as `System(payments, "")` comes back with the visible name `payments`. The explicit empty name should stay empty, with the alias used as a fallback for omitted names.
- evidence: read
- severity: low
- size: line
- cause: empty text treated as an omitted argument
- confidence: sure

## C4 named descriptions are discarded
- where: packages/diagram-formats/src/mermaid/c4/read.ts:68 (C4Reader.walk)
- scenario: `System(payments, "Payments", $descr="Processes orders")` loses its description, while supplying the same description positionally creates description rows. The named spelling should populate the same rows.
- evidence: read
- severity: medium
- size: function
- cause: element fields are read only from positional arguments
- confidence: sure

## A compact source aggregation marker becomes part of the class ID
- where: packages/diagram-formats/src/mermaid/class/parse.ts:37 (RELATION)
- scenario: With declared classes `Cart` and `Item`, `Carto--Item` creates a third class `Carto` and joins it to Item with no aggregation marker. The compact spelling of `Cart o-- Item` should join Cart to Item with a hollow diamond at Cart.
- evidence: read
- severity: medium
- size: function
- cause: greedy identifier consumes the source marker
- confidence: sure

## Classes introduced by a member inside a namespace escape that namespace
- where: packages/diagram-formats/src/mermaid/class/read.ts:64 (ClassReader.walk)
- scenario: Inside `namespace Billing {` put `Invoice : +total` without a separate class declaration. Invoice is created with its attribute but placed at the root, while adding `class Invoice` inside the same block places it in Billing.
- evidence: read
- severity: medium
- size: function
- cause: implicit declarations omit the current namespace
- confidence: sure

## Multiline class annotations are reimported as members
- where: packages/diagram-formats/src/mermaid/class/write.ts:103 (ClassWriter.node)
- scenario: A class box with annotation row `<<internal\nservice>>` and name row `Billing` writes the annotation across two physical lines. Reimport interprets the fragments as two attributes. The writer should preserve it as one annotation or warn about flattening it.
- evidence: read
- severity: low
- size: function
- cause: annotations bypass single-line encoding
- confidence: sure

## Class export loses an explicit top-to-bottom direction
- where: packages/diagram-formats/src/mermaid/class/write.ts:168 (writeClassDiagram)
- scenario: Import a diagram with `direction TB`, then export and reimport. The first page has `direction: 'down'` and the final page omits direction. Explicit top-to-bottom should round-trip just like `direction LR`.
- evidence: read
- severity: low
- size: line
- cause: writer elides a default that the reader leaves unspecified
- confidence: sure

## Class export silently replaces ordinary note connectors
- where: packages/diagram-formats/src/mermaid/class/write.ts:82 (ClassWriter.constructor)
- scenario: A class-to-note connector labeled `See details` with an arrow exports as `note for Class "…"`. Reimport creates an unlabeled, unmarked, dashed connector in the opposite direction. The writer should warn about the label and arrow that attaching a note this way cannot carry.
- evidence: read
- severity: medium
- size: function
- cause: attached-note path bypasses relationship output and loss checks
- confidence: sure

## Positioned shapes suppress the warning for discarded explicit sizes
- where: packages/diagram-formats/src/mermaid/common/coverage.ts:38 (mermaidNode)
- scenario: Export a positioned class box with a short name and an explicit width of 400. Export warns that its position is lost, but suppresses the size warning solely because the box had a position. The short class is sized afresh on reading, so the independently lost width should also be reported.
- evidence: read
- severity: medium
- size: line
- cause: position is treated as a proxy for whether size matters
- confidence: sure

## C4 export moves bracketed relationship technology into the caption
- where: packages/diagram-formats/src/mermaid/c4/write.ts:92 (C4Writer.rel)
- scenario: Import `Rel(api, jobs, "Sends batches", "Job[]")`. The reader forms `Sends batches [Job[]]`, then the writer's suffix matcher rejects the inner closing bracket and emits the entire string as the relationship caption. The technology should remain the fourth macro argument.
- evidence: read
- severity: low
- size: function
- cause: suffix matcher cannot handle brackets within technology names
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
