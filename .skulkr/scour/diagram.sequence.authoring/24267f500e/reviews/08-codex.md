## Note, Mark, and drag authoring can edit a sequence behind a locked one
- where: packages/diagram/src/sequence/authorPlace.ts:20 (sequenceAt)
- scenario: Put a locked sequence in front of an unlocked one with overlapping root bounds. Click the overlap with Note or Mark, or start a Message, Note, or Fragment drag there. The hit test skips the locked root before resolving which root is under the pointer, so the lower diagram changes. Participant resolves the front root first and blocks the edit at the same point.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorActions.ts, packages/diagram/src/sequence/authorDrags.ts
- size: function
- cause: lock filtering before hit resolution
- confidence: sure

## A small vertical drag can reconnect a message endpoint on a densely activated lifeline
- where: packages/diagram/src/sequence/actions.ts:90 (proposed)
- scenario: Nest enough activations on one lifeline that the endpoint drawn at the innermost activation edge is nearer the neighboring column center. Drag the endpoint a few pixels vertically at its drawn x. Release picks the neighboring participant even though the endpoint did not move horizontally. The reconnect should account for the endpoint's drawn offset before choosing a column.
- evidence: read
- severity: low
- size: function
- cause: absolute pointer snapping ignores activation offset
- confidence: sure

## Message authoring previews the pointer instead of the snapped destination
- where: packages/diagram/src/sequence/authorDrags.ts:135 (createDrawMessageAction)
- scenario: Drag from A toward B and release well past B, or between B and C with B nearest. The preview line ends at the pointer while the operation creates an endpoint at B. It should show the selected lifeline as the destination before release.
- evidence: read
- severity: medium
- size: line
- cause: overlay and edit use different destination coordinates
- confidence: sure

## A mostly horizontal row drag can move a message across its activation mark
- where: packages/diagram/src/sequence/actions.ts:95 (proposed)
- scenario: Put an unlabelled, unnumbered message first, followed by a standalone activate mark on its recipient. Grab the message line, drag horizontally with a one-unit downward drift, and release. The slots either side of the mark straddle the line, and slotNear picks the one after the mark. The preview shifts the message only one unit, but the commit changes the order so the message now meets an already active lifeline.
- evidence: read
- severity: medium
- size: function
- cause: drop slot follows the absolute grab point without preserving the source position
- confidence: sure

## A loop collapses in the preview even when its grabbed end has only moved vertically
- where: packages/diagram/src/sequence/actions.ts:120 (endPreview)
- scenario: Grab a self-message's destination a few pixels off center within its endpoint grip and move vertically. The proposed x is the pointer's absolute x and differs from the drawn endpoint's x, so the loop becomes a short straight line in the preview. Releasing on that lifeline keeps the self-message and the loop returns.
- evidence: read
- severity: medium
- size: function
- cause: endpoint preview drops the press offset and tests exact coordinate equality
- confidence: sure

## Adding a participant can collide with an existing participant's generated head ID
- where: packages/diagram/src/sequence/author.ts:32 (newParticipant)
- scenario: Render a sequence with the single participant ID `P1/text`, which is valid on its own. Use the Participant tool to add the next default participant. The allocator sees `P1` as free, but its label node and the existing participant's head both have the ID `<root>/head:P1/text`. The default commit throws in sequenceSpecs instead of adding the participant.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/actions.ts, packages/diagram/src/sequence/layer.ts
- size: design
- cause: generated part suffixes share a namespace with unescaped user IDs
- confidence: sure

## Dragging a message can carry an unrelated participant or box with the same ID
- where: packages/diagram/src/sequence/actions.ts:48 (carries)
- scenario: Render a participant with ID `a` and a message with ID `a`. Both render with distinct scene IDs under sequenceSpecs. Drag the message body vertically. The participant's head and lifeline also get the vertical preview offset and snap back on release, while the edit moves only the message. A box sharing the step ID is similarly carried.
- evidence: read
- severity: medium
- size: function
- cause: step preview matches raw IDs across part kinds
- confidence: sure

## Fragment authoring previews a full-width box for a narrow wrapped run
- where: packages/diagram/src/sequence/authorDrags.ts:181 (createWrapFragmentAction)
- scenario: In a diagram with five lifelines, wrap a message between the first two. The preview rectangle extends past the fifth lifeline, but the committed fragment layout wraps only the heads and content of the first two. With no wrapped steps the two widths can differ in the other direction because the committed tab imposes a minimum width. The preview should use the bounds of the fragment the action proposes.
- evidence: read
- severity: medium
- size: function
- cause: overlay computes independent bounds from all columns
- confidence: sure

## A sequence containing only lifeline marks gives intermediate insertion slots slivers
- where: packages/diagram/src/sequence/authorPlace.ts:79 (slotNear)
- scenario: Add several activate or deactivate marks to a sequence before drawing any messages. Every slot is in the one cluster, so the two missing outer neighbors take the nearest-center fallback. The intermediate slots then have bands at most three world units tall, even though the head and foot supply room to distribute the slots. This makes inserting between the marks hard at normal zoom and worse when zoomed out.
- evidence: read
- severity: low
- size: function
- cause: the only cluster gets no row-sized selection band
- confidence: sure

## The Mark tool adds an invisible deactivation when no activation is open
- where: packages/diagram/src/sequence/authorSteps.ts:133 (insertMark)
- scenario: Select Deactivate and click a lifeline in a new sequence. The action writes an undo entry containing a deactivate step. RowWalk.close has no opener to pop, so no part represents the new mark and the canvas cannot select or delete it. The click should either be refused or produce a mark that can be seen and edited.
- evidence: read
- severity: medium
- size: design
- cause: deactivation authoring ignores the activation stack at the insertion slot
- confidence: sure

## Files read

packages/diagram/src/sequence/actions.ts
packages/diagram/src/sequence/author.ts
packages/diagram/src/sequence/authorActions.ts
packages/diagram/src/sequence/authorDrags.ts
packages/diagram/src/sequence/authorParams.ts
packages/diagram/src/sequence/authorPlace.ts
packages/diagram/src/sequence/authorSteps.ts
<!-- done: 10 findings, files read: 7 -->
