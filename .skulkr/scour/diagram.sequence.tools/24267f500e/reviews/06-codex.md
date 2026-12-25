## The first mark in a fragment can attach to a message outside the frame
- where: packages/diagram/src/sequence/rows.ts:193 (RowWalk.fragment)
- scenario: Put an activation for B immediately after A → B, then wrap only the activation in a loop. The first section inherits the previous message's Y, so the activation starts above the frame. Later sections clear this state and place such a mark inside the frame.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: previous-message state survives entry into the first section
- confidence: sure

## A destruction with no adjacent message can slide to the bottom as rows are added
- where: packages/diagram/src/sequence/rows.ts:184 (RowWalk.mark), packages/diagram/src/sequence/rows.ts:255 (walkRows)
- scenario: Use the Mark tool to destroy B after a note, then add several messages between A and C below it. B's cross follows the diagram bottom because the mark stores a null fallback. It should stay at the marked row when no message terminates B.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unresolved destroy uses the global bottom instead of the mark position
- confidence: sure

## Two destroy marks can leave a ghost cross after Delete
- where: packages/diagram/src/sequence/rows.ts:184 (RowWalk.mark)
- scenario: Add two destroy marks for B before B's final message. Both marks are accepted by insertMark, but the later one overwrites destroyedBy. Deleting the visible cross removes only that mark, and the earlier mark recreates the same cross on rebuild.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorSteps.ts
- size: function
- cause: duplicate destroy marks share one displayed cross with one deletion reference
- confidence: sure

## Side notes silently discard all but the leftmost participant
- where: packages/diagram/src/sequence/rows.ts:164 (RowWalk.note), packages/diagram/src/sequence/types.ts:42 (SeqNote)
- scenario: Construct a note with over: ['A', 'B'] and side: 'right', two options allowed together by the public type. The note always sits to the right of the leftmost lifeline, even when B is far from A. The side option is documented as beside a single participant, while a note over two is documented to span them. The type should reject the combination or layout should define how the two options compose.
- evidence: read
- severity: low
- fix:
- size: design
- cause: a side note and a spanning note share one unrestricted shape
- confidence: sure

## Sequence-only Delete can leave the operands selected
- where: packages/diagram/src/sequence/select.ts:110 (createSequenceDeleteAction)
- scenario: Supply the operands dep that the Delete action requires, without a selection dep, and delete a sequence part through a custom commit. The edit runs, but the action clears only the optional selection dep. The operands still name the deleted part, whereas default Delete clears them.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selection is cleared through a different dep than the one Delete reads
- confidence: sure

## Clearing a default head label leaves stale text in the scene
- where: packages/diagram/src/sequence/textEdit.ts:26 (useSequenceTextEdit)
- scenario: Open the in-place editor for participant A whose label defaults to its id. Clear the text and finish. The editor stores an empty string, but setSequenceText treats it as the existing fallback A and foldSequenceText returns without restoring the rendered A. The head is blank until the sequence is rebuilt.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/commit.ts
- size: function
- cause: a normalized no-op leaves the editor's raw text committed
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

<!-- done: 6 findings, files read: 9 -->
