## Message spacing runs out when nested activations move an endpoint inward
- where: packages/diagram/src/sequence/columns.ts:65 (needsOf)
- scenario: Open 12 nested activations on A using activation marks and then send a message with a measured 200-unit label from A to adjacent B. With ordinary narrow heads the solver gives the columns 240 units of separation. The message starts 60 units right of A and has only 180 units of line left to B, so the centered 200-unit label extends 10 units past each end. Column spacing should account for the offsets of the bars the message actually meets.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/rows.ts
- size: function
- cause: fixed message allowance ignores activation depth
- confidence: sure

## Sequence hit geometry stays at the document pose when an ancestor scrolls
- where: packages/diagram/src/sequence/layer.ts:69 (collectSequences)
- scenario: Place a sequence inside a scrollable container and scroll its content. The sequence moves on screen, but the collector builds its pointer-to-local transform from the unscrolled document pose. A press on a visible head can miss and authoring can target the old column or row instead of the one under the pointer. The affordance-region offset also uses this unscrolled origin.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorPlace.ts
- size: design
- cause: pointer geometry uses document poses
- confidence: sure

## Redo reapplies a rejected edit to a participant's displayed name
- where: packages/diagram/src/sequence/commit.ts:174 (foldSequenceText)
- scenario: Clear the head text of a participant whose label already falls back to its ID. The text editor records the empty text and the fold undoes it without making a replacement entry. Redo can now restore the empty child text even though the sequence data still says to display the participant ID. The rejected edit should leave the displayed text and history consistent.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/textEdit.ts
- size: design
- cause: rejected text edit remains on the redo stack
- confidence: sure

## A destruction cross at a message endpoint cannot be clicked
- where: packages/diagram/src/sequence/layer.ts:125 (regionsOf)
- scenario: Destroy B, then send the final message from A to B with no activation open on B. The destruction cross is centered on the message's destination. Its entire 12-by-12 grip lies inside the 14-by-14 destination handle, and the ends affordance wins first. Clicking the cross selects the message, so Delete removes the message instead of allowing the user to remove the destruction mark.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/select.ts
- size: design
- cause: endpoint hit priority masks the whole cross
- confidence: sure

## A skipped message can move a created head back to the top
- where: packages/diagram/src/sequence/columns.ts:40 (createdHeads)
- scenario: Import a sequence through the Diagram JSON reader with a message from a misspelled participant ID to B, then a create mark for B, then a valid message to B. JSON accepts string endpoint IDs and the row walker skips the misspelled message. The creation scan still counts its B endpoint as a prior use, so B starts at the top even though its first drawn use is after the create.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/rows.ts, packages/diagram/src/sequence/authorSteps.ts
- size: function
- cause: creation scan and row layout disagree on drawable messages
- confidence: sure

## A box with no drawable members still pushes the diagram down
- where: packages/diagram/src/sequence/layout.ts:67 (sequenceLayout)
- scenario: Load a Diagram JSON sequence with ordinary participants and a labeled box with an empty member list. No box or label is drawn, but the layout still adds its label height and box padding above the heads. An absent box should occupy no vertical space.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: top spacing counts boxes that the placement pass drops
- confidence: sure

## Resizing a rotated sequence during an edit shifts its visual origin
- where: packages/diagram/src/sequence/commit.ts:96 (rebuild)
- scenario: Set a sequence root to a quarter turn and add a long label that increases its width by 100. Rebuild keeps the root's local x and y and installs the new width. Core rotates around the box center, so the drawn top-left moves by 50 units right and 50 units up before any changes to the parts' local offsets. The commit should keep the same visual origin used by the sequence's placement and edit preview.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: resize keeps the untransformed corner while the rotation pivot moves
- confidence: sure

## An endpoint on a lower sequence steals presses from the sequence above it
- where: packages/diagram/src/sequence/layer.ts:150 (createSequenceLayer)
- scenario: Overlap two sequences so that a note on the upper one covers a message endpoint on the lower one. The global ends affordance is tested before any note region, so pressing the visible note at that point grabs the lower message endpoint and a drag can reconnect it. The upper sequence should receive that press.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: endpoint priority is applied across roots
- confidence: sure

## A hidden message can still be grabbed and reconnected
- where: packages/diagram/src/sequence/layer.ts:124 (regionsOf)
- scenario: Hide a plain, unlabeled message with the scene's visibility controls while leaving the sequence root visible. Both endpoint regions still claim presses where the invisible message was, and dragging one can reconnect the message. The collector checks visibility of the root and region registration never checks visibility of the message node.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: region visibility only follows the sequence root
- confidence: sure

## Rebuilding a sequence unhides previously hidden parts
- where: packages/diagram/src/sequence/commit.ts:93 (rebuild)
- scenario: Hide a message via the scene's visibility API, then change the sequence theme or edit another part of the sequence. The rebuild removes the hidden message and adds a fresh visible node under the same ID. The message reappears even though the edit did not change its visibility.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: replacement specs discard scene visibility state
- confidence: sure

## Default text measurement leaves too little room for full-width labels
- where: packages/diagram/src/sequence/metrics.ts:60 (seqMeasure)
- scenario: Use the documented sequenceSpecs call without a measure callback and render a long Japanese message with a font whose ideographs have full-em advances. At 12px a 20-ideograph label is laid out as 144 units wide instead of about 240. Typical narrow heads and the 40-unit message allowance give only 184 units between the lifelines, so the painted unwrapped label extends beyond them and beyond its recorded text grip.
- evidence: read
- severity: medium
- fix: packages/diagram/src/rowMeasure.ts
- size: function
- cause: every code point is estimated at 0.6 em
- confidence: sure

## Files read

packages/diagram/src/sequence/columns.ts
packages/diagram/src/sequence/commit.ts
packages/diagram/src/sequence/edit.ts
packages/diagram/src/sequence/fixture.ts
packages/diagram/src/sequence/index.ts
packages/diagram/src/sequence/layer.ts
packages/diagram/src/sequence/layout.ts
packages/diagram/src/sequence/metrics.ts

<!-- done: 11 findings, files read: 8 -->
