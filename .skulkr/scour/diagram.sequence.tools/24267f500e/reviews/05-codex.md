## A destruction with no adjacent message falls below unrelated later rows
- where: packages/diagram/src/sequence/rows.ts:184 (RowWalk.mark)
- scenario: Use the Mark tool to destroy B between two A-to-C messages, with no subsequent message involving B. The pending entry stores null and walkRows puts the cross at the bottom of the entire diagram. It should fall at the destruction row when there is no message to anchor it.
- evidence: read
- severity: medium
- size: line
- cause: missing row fallback for a pending destruction
- confidence: sure

## An opening fragment mark can attach above its own fragment
- where: packages/diagram/src/sequence/rows.ts:205 (RowWalk.fragment)
- scenario: Put an A-to-B message immediately before a loop whose first step activates B. The activation starts at the preceding message, above the loop header, because the first section inherits the outer list's last message. The mark should start inside the loop's first section.
- evidence: read
- severity: medium
- size: line
- cause: prior message retained across the first section boundary
- confidence: sure


## A second destruction makes the first cross reappear after Delete
- where: packages/diagram/src/sequence/rows.ts:184 (RowWalk.mark)
- scenario: Use the Mark tool twice to destroy the same participant. Only one cross is drawn and its trait names the last mark. Select it and Delete. The earlier mark still draws a cross, so deleting the visible destruction does not restore the lifeline.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorSteps.ts, packages/diagram/src/sequence/rows.ts, packages/diagram/src/sequence/specs.ts
- size: design
- cause: multiple destruction marks collapse into one part with one deletion reference
- confidence: sure

## A folded note can reserve less vertical space than its measured text
- where: packages/diagram/src/sequence/rows.ts:164 (RowWalk.note)
- scenario: Give a wide note several lines of text. Once the fold exceeds the 12 units of vertical padding, noteSpecs subtracts more than that padding via contentBox and hands the text renderer a box shorter than the measured text. Layout should reserve the fold as well as text and padding.
- evidence: read
- severity: medium
- size: function
- cause: note measurement bypasses the outline's content sizing
- confidence: sure

## Fragment and participant box borders discard their own dash and stroke width
- where: packages/diagram/src/sequence/specs.ts:188 (fragmentSpecs)
- scenario: Draw a colored region or participant box with colors containing strokeWidth: 3 and dash: [6, 4]. Both fragmentSpecs and boxSpecs merge the override, then pass a one-unit solid border to body. Those fields work on participant heads through the same body helper.
- evidence: read
- severity: low
- size: line
- cause: hard-coded border settings take precedence over the merged style
- confidence: sure

## Mixed Delete delegates selection clearing to an unrelated-node callback
- where: packages/diagram/src/sequence/select.ts:110 (createSequenceDeleteAction)
- scenario: Supply an others callback that removes ordinary nodes and a commit callback that reports sequence edits to a host. Delete a selected message and ordinary node together. With the message part still present while the host applies the report, the message stays selected. The action promises to empty selection and does so for the same commit callback when only the message is selected.
- evidence: read
- severity: low
- size: line
- cause: selection clearing is conditional on having no ordinary operands
- confidence: sure

## A side note can silently ignore additional participants
- where: packages/diagram/src/sequence/types.ts:42 (SeqNote)
- scenario: Construct SequenceData directly with a note over A and B and side set to right. The declared type accepts it, but layout places the note beside the leftmost participant while the fragment reach uses both named participants. NewSeqNote already restricts side notes to a single participant.
- evidence: read
- severity: low
- size: design
- cause: persisted note type does not distinguish side notes from spanning notes
- confidence: sure

## Files read
packages/diagram/src/sequence/rows.ts
packages/diagram/src/sequence/select.ts
packages/diagram/src/sequence/selected.ts
packages/diagram/src/sequence/specs.ts
packages/diagram/src/sequence/textEdit.ts
packages/diagram/src/sequence/toolOptions.ts
packages/diagram/src/sequence/tools.ts
packages/diagram/src/sequence/trait.ts
packages/diagram/src/sequence/types.ts
<!-- done: 7 findings, files read: 9 -->
