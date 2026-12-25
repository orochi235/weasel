## A destroy mark can end a lifeline on an outgoing message
- where: packages/diagram/src/sequence/rows.ts:146 (RowWalk.message)
- scenario: With A, B, and C, put a destroy mark on B before B sends a final message to C and A sends the destruction message to B. The outgoing message consumes the pending mark and draws the cross one row early. The pending mark is documented to end the lifeline at the next message to B.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pending destruction consumed by either endpoint
- confidence: sure

## A note or fragment click can select a message with the same step ID
- where: packages/diagram/src/sequence/select.ts:24 (sequencePartNodeOf)
- scenario: Draw a message and a note both named `status`. The scene specs give them distinct IDs, `msg:status` and `note:status`. Clicking the note searches for the message first and selects it. Selection should resolve to the node whose affordance was clicked.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/layer.ts
- size: function
- cause: step affordances omit the step kind
- confidence: sure

## A fragment can start an activation above its own header
- where: packages/diagram/src/sequence/rows.ts:207 (RowWalk.fragment)
- scenario: After a request to B, place a loop whose first step activates B. Entering the loop advances past the header but retains the previous request as `last`. The activation inside the loop starts on the request above the loop. A leading mark in a later section uses the new section's position because the prior section clears `last`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stale previous message at first section entry
- confidence: sure

## A fragment's tab ignores its custom fill
- where: packages/diagram/src/sequence/specs.ts:199 (fragmentSpecs)
- scenario: Set a loop's colors to include a custom fill. Its body uses that fill and its tab uses the theme's container fill, although the specs API promises each part's own colors over the theme.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tab fill bypasses the fragment color override
- confidence: sure

## A side note accepts multiple participants and silently drops all but the leftmost
- where: packages/diagram/src/sequence/types.ts:46 (SeqNote)
- scenario: A typed caller creates a note with `over: ['A', 'B']` and `side: 'right'`. The note draws next to the leftmost lifeline regardless of the other ID. The public type should enforce the documented single-participant form for side notes.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/rows.ts, packages/diagram/src/sequence/columns.ts
- size: design
- cause: one participant-list type for side and spanning notes
- confidence: sure

## A multiline note can have less text space than its measured label
- where: packages/diagram/src/sequence/rows.ts:163 (RowWalk.note)
- scenario: Put four lines of text in a wide note using a measure that returns 18 units per line. The row allocates 84 units of height. A note at least 80 units wide loses 20 units to the fold in the text spec's content box, leaving 64 units for a 72-unit label. The row should allocate enough space for the measured label below the fold.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/columns.ts
- size: function
- cause: note sizing omits the outline's content inset
- confidence: sure

## Deleting an unlocked sequence part can report an edit to a locked sequence
- where: packages/diagram/src/sequence/select.ts:109 (createSequenceDeleteAction)
- scenario: Select an unlocked head, then lock a different child of the same sequence and press Delete in a DiagramView with an onEditSequence callback. Core checks the deletion of the selected node, and the sequence wrapper reports a root edit despite the locked sibling. A lock on any part is supposed to hold the whole sequence because the edit rebuilds its children.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: delete delegates to the custom commit without checking the sequence lock
- confidence: sure

## A newly opened activation can extend below its destruction cross
- where: packages/diagram/src/sequence/rows.ts:101 (RowWalk.close)
- scenario: Place a destroy mark on B immediately before a message to B whose receive end starts an activation. The same message starts the bar and terminates the lifeline, but the eight-unit minimum draws a bar below the cross. A bar open at destruction should end at the cross.
- evidence: read
- severity: low
- fix:
- size: function
- cause: minimum bar height overrides the terminal row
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

<!-- done: 8 findings, files read: 9 -->
