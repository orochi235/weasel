## Architecture export silently resets custom junction dimensions and padding
- where: packages/diagram-formats/src/mermaid/architecture/coverage.ts:18 (ARCHITECTURE_COVERAGE)
- scenario: Export an unlabelled start node sized 30 by 60 with padding 8. It reads back as a 12 by 24 junction with padding 0, with no loss warning for any of those properties. The exemptions should cover the junction defaults.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/architecture/coverage.ts
- size: function
- cause: junction exemptions check outline alone
- confidence: sure

## Architecture export silently discards compass ports on group connectors
- where: packages/diagram-formats/src/mermaid/architecture/write.ts:94 (ArchWriter.edge)
- scenario: Export a connector with fromPort n from a group that holds a service. The writer uses T at the group proxy without warning, even though the reader deliberately drops the side at every group end. Export should warn that this port will be lost.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/architecture/write.ts
- size: line
- cause: port validation ignores group endpoints
- confidence: sure

## Architecture export strips nonbreaking spaces preserved on import
- where: packages/diagram-formats/src/mermaid/architecture/write.ts:19 (trimmed)
- scenario: Import `service a[&nbsp;API&nbsp;]` and export it again. The imported title has a nonbreaking space on both ends, which the writer strips. The reader supports preserving those spaces through entity syntax.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/architecture/write.ts
- size: function
- cause: title trimming treats nonbreaking spaces as disposable
- confidence: sure

## Nested columns auto leaves the previous column count in effect
- where: packages/diagram-formats/src/mermaid/block/read.ts:118 (BlockReader.walk)
- scenario: Put `columns 2` and then `columns auto` inside a group with three blocks. The group retains two columns while the same sequence at the top level restores auto. The nested grid should also use auto.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/block/read.ts
- size: line
- cause: nested auto never clears the stored count
- confidence: sure

## Block export flattens multiline connector labels without warning
- where: packages/diagram-formats/src/mermaid/block/write.ts:143 (BlockWriter.link)
- scenario: Export an edge labelled with Request and Retry on separate lines. The writer encodes the newline as an entity, but the block reader joins the decoded lines with a space. The block coverage promises to keep the label and neither path warns of flattening.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/block/read.ts
- size: line
- cause: imported connector label lines are joined with spaces
- confidence: sure

## Block groups accept IDs their own connectors cannot reference
- where: packages/diagram-formats/src/mermaid/block/parse.ts:139 (block)
- scenario: A group declared as `block:api--west` imports successfully. Add `client --> api--west` and the link lexer treats the internal double hyphen as a second connector, producing an unintended node and two edges in place of the reference to the group. Group declarations and references should agree on the accepted ID grammar.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/block/parse.ts
- size: line
- cause: group ID grammar is wider than endpoint ID grammar
- confidence: sure

## C4 export silently drops row styles that match a C4 face in the wrong position
- where: packages/diagram-formats/src/mermaid/c4/coverage.ts:21 (C4_COVERAGE)
- scenario: Export a Container whose description row is bold. Bold is a built-in face for the element name so coverage suppresses the warning for the bold description too. The resulting description reads back as plain text.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/mermaid/c4/coverage.ts
- size: function
- cause: row face exemption ignores the row's role
- confidence: sure

## Files read

packages/diagram-formats/src/mermaid/architecture/coverage.ts
packages/diagram-formats/src/mermaid/architecture/parse.ts
packages/diagram-formats/src/mermaid/architecture/read.ts
packages/diagram-formats/src/mermaid/architecture/write.ts
packages/diagram-formats/src/mermaid/block/coverage.ts
packages/diagram-formats/src/mermaid/block/parse.ts
packages/diagram-formats/src/mermaid/block/read.ts
packages/diagram-formats/src/mermaid/block/write.ts
packages/diagram-formats/src/mermaid/c4/coverage.ts
<!-- done: 7 findings, files read: 9 -->
