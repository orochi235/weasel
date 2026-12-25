## The first activation inside a fragment can start above its border
- where: packages/diagram/src/sequence/rows.ts:180 (RowWalk.mark)
- scenario: Put a message A → B immediately before a loop whose first step is `activate B`. The mark reuses the outside message's y because entering the loop leaves `last` set, so the bar begins above the loop header. It should start inside the loop at its mark.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rows.ts
- size: line
- cause: previous message carried across a fragment boundary
- confidence: sure

## Tall notes reserve less text height than they measure
- where: packages/diagram/src/sequence/rows.ts:162 (RowWalk.note)
- scenario: Add a note with four ordinary lines and one line wide enough for an 80-unit box. The row adds 12 units to measured text height, but noteSpecs takes the text rectangle from contentBox, which removes 20 units for the fold on a sufficiently tall and wide box. The text node is eight units shorter than the measured text. The row should reserve the entire measured block below the fold.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rows.ts
- size: function
- cause: note layout omits folded-corner inset
- confidence: sure

## Selection can resolve a note to a message with the same model ID
- where: packages/diagram/src/sequence/select.ts:24 (sequencePartNodeOf)
- scenario: Build a sequence with a message and note both named `request`, which sequenceSpecs accepts because their scene IDs have different prefixes. Click the note's body. The generic step lookup finds `msg:request` first, so the click selects the message rather than the note it hit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/select.ts, packages/diagram/src/sequence/layer.ts
- size: design
- cause: step hit scratch drops the step kind
- confidence: sure

## Deleting a selected note can also delete an unrelated message
- where: packages/diagram/src/sequence/select.ts:54 (removing)
- scenario: Build a sequence with a message and note both named `request`, select the note by its scene ID `seq/note:request`, and press Delete. Although the selected part's kind is available, the deletion removes every step with that ID, including the message. It should remove only the selected note.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/select.ts, packages/diagram/src/sequence/authorSteps.ts
- size: design
- cause: deletion discards the selected step kind
- confidence: sure

## Outer activation bars paint over nested bars
- where: packages/diagram/src/sequence/specs.ts:111 (participantSpecs)
- scenario: Import a nested call on B with two activations, then close the inner and outer activations in order. The row walk emits the inner bar first because it closes first. The specs paint the opaque outer bar afterward, covering the left half and left outline of the inner bar. The nested bar should paint above the outer bar where they overlap.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts
- size: function
- cause: paint order follows stack pop order
- confidence: sure

## Activation marks leave indistinguishable insertion slots
- where: packages/diagram/src/sequence/rows.ts:107 (RowWalk.steps)
- scenario: Start with a standalone activation on B and use the Message tool to insert a call immediately before or after the mark. The slots on either side have identical y coordinates because the mark never advances the row cursor. Nearest-slot lookup therefore offers only one of the two positions at any pointer y, although their ordering determines whether the call meets the activation bar.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rows.ts, packages/diagram/src/sequence/authorPlace.ts
- size: design
- cause: distinct insertion positions share one coordinate
- confidence: sure

## Deleting a repeated destruction can bring its cross back
- where: packages/diagram/src/sequence/rows.ts:184 (RowWalk.mark)
- scenario: Use the Mark tool to add two destruction marks for B with no intervening message involving B. Both insertions are allowed, but the single cross carries only the last mark's reference. Select the cross and delete it. The earlier mark now supplies the cross, so the supposedly deleted destruction stays visible and B remains destroyed.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/authorSteps.ts, packages/diagram/src/sequence/rows.ts, packages/diagram/src/sequence/specs.ts
- size: design
- cause: multiple destruction marks collapse to one editable reference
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
