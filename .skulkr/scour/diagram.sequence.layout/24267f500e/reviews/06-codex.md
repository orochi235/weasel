## Deep activations can push a message through its recipient
- where: packages/diagram/src/sequence/columns.ts:65 (needsOf)
- scenario: Make two neighboring participants with short names, then put 25 nested activations on the left participant before sending a short message to the right one. Their default centers are 112 units apart, but the sender's right attachment is 125 units to the right of its center. The arrow runs backward into the recipient instead of having space between the endpoints.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rows.ts
- size: design
- cause: column spacing uses a fixed activation allowance
- confidence: sure

## Large message numbers overlap the receiving lifeline
- where: packages/diagram/src/sequence/columns.ts:65 (needsOf)
- scenario: Number a diagram with adjacent short-named participants from 1000000000000 and use a 32px theme font. The first badge is measured at 30px and can extend past the receiving lifeline from the sender. Column spacing reserves a fixed 20 units for numbering, so it cannot make room for the badge actually drawn.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/rows.ts
- size: function
- cause: fixed numbering allowance ignores measured badge width
- confidence: sure

## A destruction cross cannot be selected at an incoming message's endpoint
- where: packages/diagram/src/sequence/layer.ts:126 (regionsOf)
- scenario: Add a destroy mark for B followed by an A-to-B message, with B inactive. The 12-by-12 destruction grip and the 14-by-14 receiving-end grip share a center. The ends affordance wins every point of the cross, so clicking the cross selects the message and the destroy mark cannot be selected and deleted through the canvas.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/select.ts
- size: design
- cause: endpoint precedence completely masks the destruction grip
- confidence: sure

## Redo can restore a blank head label after the editor rejected it
- where: packages/diagram/src/sequence/commit.ts:174 (foldSequenceText)
- scenario: Clear the text on a head whose label defaults to its participant ID, then close the edit. Folding undoes the blank text write and leaves it on the redo stack. Redo restores the blank text child while the root still holds the default label. A subsequent rebuild brings the ID back.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/textEdit.ts, packages/text-tools/src/editor/useSceneTextEdit.ts
- size: design
- cause: rejecting a draft through ordinary undo leaves a redo entry
- confidence: sure

## A sequence's hit regions stay at its unscrolled position
- where: packages/diagram/src/sequence/layer.ts:69 (collectSequences)
- scenario: Put a sequence inside a scrollable scene container and scroll enough to move a head clear of its old location. The scene draws the head at the scrolled position, but the sequence layer starts with its document pose. Converting that origin through the chrome frame and then mapping the region through that same frame puts the grip back at the old world coordinates. Clicking or dragging the displayed head misses.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/actions.ts
- size: design
- cause: interaction geometry uses document poses and caches them by document version
- confidence: sure

## Hidden sequence parts still claim pointer events
- where: packages/diagram/src/sequence/layer.ts:119 (regionsOf)
- scenario: Select a note, then hide its scene child with the scene visibility command or `scene.setHidden`. The root remains visible and retains the note rectangle. Clicking the now empty rectangle still produces an exclusive note hit and consumes the press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: region generation checks root visibility but ignores part visibility
- confidence: sure

## Rebuilding a sequence unhides its hidden parts
- where: packages/diagram/src/sequence/commit.ts:93 (rebuild)
- scenario: Hide a sequence's note child with `scene.setHidden`, then edit a different participant or redraw the sequence after a theme change. The rebuild removes the note and adds a visible replacement with the same ID, losing the scene visibility flag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: remove-and-add rebuild discards existing child flags
- confidence: sure

## Reordering a message can silently cancel a participant's creation
- where: packages/diagram/src/sequence/edit.ts:110 (moveStep)
- scenario: In a sequence with a valid create mark for B and a later message to B, drag the message into the slot before the mark. The move succeeds and the next layout draws B at the top, with the create mark doing nothing. Inserting the same create mark into that same resulting order through the mark tool is refused.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorSteps.ts
- size: design
- cause: reordering bypasses the authoring rule for create marks
- confidence: sure

## Reconnecting a message can silently cancel a participant's creation
- where: packages/diagram/src/sequence/edit.ts:166 (reconnectMessage)
- scenario: Start with A calling C, then a create mark for B, then a call to B. Drag the first message's receiver from C to B. The edit accepts a reference to B above its creation and the layout silently moves B's head to the top, although inserting a create mark below that same reference is refused.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorSteps.ts
- size: design
- cause: endpoint changes bypass the authoring rule for create marks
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
<!-- done: 9 findings, files read: 8 -->
