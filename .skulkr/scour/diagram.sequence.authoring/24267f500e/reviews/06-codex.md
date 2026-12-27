## Moving a fragment can target its own interior and silently do nothing
- where: packages/diagram/src/sequence/actions.ts:94 (proposed)
- scenario: Drag an outer fragment down until its frame overlaps its old bottom interior slot. The preview shows the frame moving, but the nearest slot belongs to the fragment itself and moveStep refuses the drop. Only slots outside the dragged subtree should be eligible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot lookup includes descendants of the dragged fragment
- confidence: sure

## A self-message collapses during an endpoint drag that stays on its lifeline
- where: packages/diagram/src/sequence/actions.ts:122 (endPreview)
- scenario: Grab the arrival grip of a self-message and move vertically with the pointer a pixel off the lifeline center. The rectangular loop becomes a near-zero-width horizontal line, then reappears on release because the nearest participant is still the same. The preview should preserve the loop while the drop still targets the same lifeline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preserves loop geometry only on exact endpoint equality
- confidence: sure

## Sequence authoring can edit through a locked foreground sequence
- where: packages/diagram/src/sequence/authorActions.ts:50 (clickOf)
- scenario: Overlap two sequence roots and lock the front one. Click inside both with Note or Mark, or start a Message, Note, or Fragment drag there. The action skips the front root and can edit the rear one. Participant at the same point detects the locked foreground and declines. The tools should agree on which root a press targets.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorDrags.ts, packages/diagram/src/sequence/authorPlace.ts
- size: function
- cause: hit testing removes locked roots before resolving overlap
- confidence: sure

## An authoring drag can commit to the wrong fragment branch after a section insertion
- where: packages/diagram/src/sequence/authorDrags.ts:47 (slotAnchor)
- scenario: Start a message drag at the slot at the end of the second branch of an alt. Before releasing, use addSection to insert a branch before it. The saved section index now names a different branch, and the drag inserts at the end of that branch. It should track the original branch or decline the edit if it can no longer identify it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: end-of-list anchor retains the mutable section index
- confidence: sure

## The row picker leaves tiny targets in a sequence containing only marks
- where: packages/diagram/src/sequence/authorPlace.ts:80 (slotNear)
- scenario: Add an activation and a deactivation for one participant in an otherwise empty sequence. All three slots form one cluster. The middle position, needed to draw a message within the activation, has only a three-unit band because the sole cluster bypasses band expansion. The same narrow target shrinks further when zoomed out.
- evidence: read
- severity: low
- fix:
- size: function
- cause: band expansion needs an adjacent slot cluster
- confidence: sure

## Dragging a message row leaves its activation boundary behind in the preview
- where: packages/diagram/src/sequence/actions.ts:48 (carries)
- scenario: Drag a message that starts an activation on its recipient. The message and text move, but its activation bar still starts at the old row because the bar's association is recorded in marks and the preview only checks part IDs and text targets. Applying the edit moves the activation start to the new message row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview ignores message references on activation bars
- confidence: sure

## insertStep can author duplicate creations that insertMark rejects
- where: packages/diagram/src/sequence/authorSteps.ts:70 (insertStep)
- scenario: Use insertMark to create a participant, then use exported insertStep to insert another create for the same participant earlier. Both insertions succeed, and the head moves to the first creation. Removing that first mark revives the second, which was previously invisible. insertMark rejects the same second edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: creation constraints apply only through the specialized insertion path
- confidence: sure

## Removing a participant leaves a note the README says is removed
- where: packages/diagram/src/sequence/author.ts:57 (removeParticipant)
- scenario: Remove A from a note over A and B. The note survives over B, although the package README says removing a participant takes every note naming it. The function's own documentation describes the narrower removal, so callers reading the two references get different answers.
- evidence: read
- severity: low
- fix: packages/diagram/README.md
- size: line
- cause: package documentation overstates note removal
- confidence: sure

## A message drag can preview an endpoint where the message cannot land
- where: packages/diagram/src/sequence/authorDrags.ts:134 (createDrawMessageAction)
- scenario: With two participants, drag from the first past the second into the right margin. The preview ends at the pointer, while the edit explicitly targets the second lifeline. Releasing snaps the end back to the lifeline. The preview should show the proposed target.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview uses pointer x instead of the selected column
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
