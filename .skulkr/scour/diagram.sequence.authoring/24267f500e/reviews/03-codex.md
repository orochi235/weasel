## Grabbing a participant head off-center changes the reorder threshold
- where: packages/diagram/src/sequence/actions.ts:80 (proposed)
- scenario: Grab the first head 20 units right of center and drag until the pointer is 5 units right of the second column center. The preview still shows the first head centered 15 units left of the second column, but the release inserts it after that column. The position used for reordering should agree with the dragged head's position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drop position ignores grab offset
- confidence: sure

## Dragging a self-message endpoint leaves the preview stationary
- where: packages/diagram/src/sequence/actions.ts:100 (previewOf)
- scenario: Drag the receiving end of a self-message toward another participant. The loop stays in place for the whole gesture, then becomes a straight message on release. The preview should show the moving endpoint before committing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loop preview bypass
- confidence: sure

## A single-lifeline note drag can preview an over-note and insert a side note
- where: packages/diagram/src/sequence/authorDrags.ts:123 (createDrawNoteAction)
- scenario: Start a note drag at a lifeline and release 30 world units to its right while it is still the closest lifeline. The overlay remains centered over the lifeline, but noteAt inserts a right-side note. The overlay should indicate which side will receive the note.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlay disregards resolved note side
- confidence: sure

## Removing the same mark twice can delete the next row
- where: packages/diagram/src/sequence/authorSteps.ts:166 (removeMarks)
- scenario: Pass two references to the same activation mark, followed in its list by a message. Both refs pass validation against the original list. The first removal shifts the message into that index and the second deletes it. Repeated references should remove only the original mark.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate places applied after shifting indices
- confidence: sure

## A side note silently discards a supplied span endpoint
- where: packages/diagram/src/sequence/authorSteps.ts:118 (insertNote)
- scenario: Pass over: ['client', 'server'] and side: 'right' for two existing participants. The declared input permits both fields, but the note is placed beside Client and Server is discarded. Require a single participant for a side note or define a placement that honors both endpoints.
- evidence: read
- severity: low
- fix:
- size: design
- cause: side and span share an unconstrained input shape
- confidence: sure

## Copying an existing message's arrow can prevent insertion
- where: packages/diagram/src/sequence/authorSteps.ts:96 (insertMessage)
- scenario: To match the style of an existing message, pass that SeqMessage directly as arrow when inserting a new message between different participants. SeqMessage structurally satisfies SeqArrow. Spreading it after the new id and endpoints overwrites them with the existing message's, and the duplicate id causes insertStep to return the original data. Only the arrow fields should be read.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unrestricted spread of structurally typed arrow
- confidence: sure

## Reconnecting across the fixed endpoint reverses the preview arrow
- where: packages/diagram/src/sequence/actions.ts:105 (previewOf)
- scenario: Take a right-pointing A-to-B message with a third column left of A. Drag B's end past A toward that column. The preview updates the rectangle's minimum x and width but retains the original left-to-right path, so the arrowhead now sits at the fixed endpoint A. The arrowhead should follow the moving receiving endpoint.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts
- size: design
- cause: normalized bounds lose endpoint order
- confidence: sure

## Authoring a message can overwrite a same-sequence edit made during the drag
- where: packages/diagram/src/sequence/authorDrags.ts:96 (createDrawMessageAction)
- scenario: In a host that updates a sequence from another editor or an asynchronous document update, start drawing a message and rename an existing message before releasing. planAt resolves the current root, but the insertion uses press.data and the default commit replaces the whole sequence with that proposal, restoring the old name. Preserve the intervening edit or reject a stale gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live geometry paired with press-time data
- confidence: sure

## The Participant tool starts a new sequence on top of a locked sequence
- where: packages/diagram/src/sequence/authorActions.ts:82 (createAddParticipantAction)
- scenario: Lock a visible sequence and click within its bounds with the Participant tool. sequenceAt excludes locked roots and the empty-canvas fallback starts a separate sequence over the locked one. A click on an occupied, locked sequence should leave authoring unchanged.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorPlace.ts
- size: function
- cause: locked hit conflated with empty canvas
- confidence: sure

## Files read

packages/diagram/src/sequence/actions.ts
packages/diagram/src/sequence/author.ts
packages/diagram/src/sequence/authorActions.ts
packages/diagram/src/sequence/authorDrags.ts
packages/diagram/src/sequence/authorParams.ts
packages/diagram/src/sequence/authorPlace.ts
packages/diagram/src/sequence/authorSteps.ts

<!-- done: 9 findings, files read: 7 -->
