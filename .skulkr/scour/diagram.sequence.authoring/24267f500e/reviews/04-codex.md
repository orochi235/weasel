## A multi-column note forgets the intermediate lifelines it was drawn over
- where: packages/diagram/src/sequence/authorDrags.ts:157 (createDrawNoteAction)
- scenario: Drag a note from A to C across B, then delete A and C with the participant editor. The note disappears because it was stored as over only A and C. The drag promises every crossed lifeline, so the note should remain over B.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: only the span endpoints are saved
- confidence: sure

## Dropping a fragment onto its nearest internal slot silently cancels the move
- where: packages/diagram/src/sequence/actions.ts:94 (proposed)
- scenario: Drag a fragment down across the following fragment while aiming near the dragged fragment's former bottom edge. With a populated last section, nearby slots inside the dragged fragment can be closer than the outer slot. The preview follows the pointer, but releasing over one of those slots leaves the fragment in place because moveStep rejects the destination. The drop should resolve against legal slots.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: self and descendant slots are ranked with legal destinations
- confidence: sure

## Activation bars stay behind when the fragment containing both ends is dragged
- where: packages/diagram/src/sequence/actions.ts:48 (carries)
- scenario: Wrap a pair of messages with activation and deactivation flags inside a fragment, then drag the fragment. Both messages move in the preview while the activation bar stays at the old row. A bar wholly inside the fragment should move with its two anchors.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: activation parts carry a participant ID and mark references that the step carry predicate ignores
- confidence: sure

## Note, Mark and authoring drags can edit a sequence behind a locked one
- where: packages/diagram/src/sequence/authorPlace.ts:21 (sequenceAt)
- scenario: Overlap two visible sequences and lock a part of the front one. On their overlap Participant refuses the press, but Note and Mark clicks and message, note and fragment drags can edit the rear sequence. The front sequence still occupies the hit location and should block these presses consistently.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorActions.ts, packages/diagram/src/sequence/authorDrags.ts
- size: function
- cause: the normal authoring hit test filters locked roots before resolving which root is in front
- confidence: sure

## A drag anchored at a section's end can land in a different branch
- where: packages/diagram/src/sequence/authorDrags.ts:45 (slotAnchor)
- scenario: Start drawing a message at the end of an alt fragment's second branch. While the drag is active, use addSection to insert a new branch ahead of it. Release the message. The saved section index now names a different branch, and the message is silently inserted at that branch's end. The drag should follow the original branch or cancel if its anchor is gone.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: list-end anchors retain a mutable section ordinal
- confidence: sure

## Reconnecting a message to its other endpoint previews a collapsing line instead of a loop
- where: packages/diagram/src/sequence/actions.ts:124 (endPreview)
- scenario: Drag the destination of an ordinary A-to-B message onto A. The preview becomes a nearly zero-width horizontal line, while releasing there commits an A-to-A self-message with a loop. Approaching the destination lifeline should preview the loop that will be committed.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the preview uses pointer coordinates and only preserves existing loop geometry
- confidence: sure

## Adding an earlier lifeline mark can silently undo an existing creation
- where: packages/diagram/src/sequence/authorSteps.ts:134 (insertMark)
- scenario: Create B partway down a sequence, then place an Activate mark on B above its creation. The action accepts the mark, and layout moves B's head to the top because the activation now names B first. The old create mark remains in the data and blocks another Create action on B. Inserting the earlier mark should preserve the existing creation or reject the edit.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: creation order is validated only when inserting a create mark
- confidence: sure

## Wrapping with an empty run can create a fragment after a stationary press rebases to a different slot
- where: packages/diagram/src/sequence/authorDrags.ts:178 (createWrapFragmentAction)
- scenario: Start a fragment gesture just before a message, then resize the text of an earlier row while the gesture is active. Release at the original pointer position. The press anchor follows the message to its new slot, but the release uses the original world coordinate against the new layout. It can wrap intervening rows even though the pointer stayed still. A still release should insert an empty fragment at the rebased anchor.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the two ends of the drag use different anchoring rules
- confidence: sure

## Files read

packages/diagram/src/sequence/actions.ts
packages/diagram/src/sequence/author.ts
packages/diagram/src/sequence/authorActions.ts
packages/diagram/src/sequence/authorDrags.ts
packages/diagram/src/sequence/authorParams.ts
packages/diagram/src/sequence/authorPlace.ts
packages/diagram/src/sequence/authorSteps.ts

<!-- done: 8 findings, files read: 7 -->
