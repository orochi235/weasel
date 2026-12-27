## Message spacing allows a nested activation to reverse a call's visible direction
- where: packages/diagram/src/sequence/columns.ts:65 (needsOf)
- scenario: Use two default-width participants and issue nested calls from the left participant with activate: 'from'. At depth 10, a 100-unit label gets 140 units of center spacing, but the source endpoint shifts 50 units into the gap, leaving only 90 units of line for the label. With 24 unlabeled calls the columns remain 112 units apart and the departure shifts 120 units, reversing the arrow.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/rows.ts
- size: design
- cause: fixed horizontal allowance for activation depth
- confidence: sure

## Redo restores a discarded empty participant label to the scene
- where: packages/diagram/src/sequence/commit.ts:174 (foldSequenceText)
- scenario: Clear the text of a participant whose displayed label is its id. The text editor records the empty text on the child, then folding undoes that entry and skips the data commit because the label falls back to the id. Redo can now replay the child-only edit and blank the head even though the sequence data still says to display the id.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/textEdit.ts, packages/text-tools/src/editor/useSceneTextEdit.ts
- size: design
- cause: undo of provisional text leaves a redo entry
- confidence: sure

## A message end covers the entire destruction cross it lands on
- where: packages/diagram/src/sequence/layer.ts:150 (createSequenceLayer)
- scenario: Place a destroy mark for B before an incoming A-to-B message with no activation at B. Layout puts the cross at that message's destination. Its 12-by-12 selection region lies wholly inside the destination's 14-by-14 region, which the composed layer always checks first. Clicking anywhere on the cross targets the message end, so the destruction cannot be selected and deleted from the cross.
- evidence: read
- severity: medium
- size: design
- cause: unconditional priority for message ends over destruction marks
- confidence: sure

## Scrolling an ancestor leaves sequence presses at the unscrolled position
- where: packages/diagram/src/sequence/layer.ts:69 (collectSequences)
- scenario: Put a sequence inside a scrollable frame and scroll the frame by 60 units. The canvas adapter includes that scroll in the drawn pose. The collector uses the document pose, so pointer-to-row and pointer-to-column conversion reads the unscrolled position. The region builder also starts at the unscrolled origin and its invert-and-reapply of the chrome transform leaves an unrotated head's hit rectangle at its old position.
- evidence: read
- severity: medium
- size: design
- cause: document pose used for pointer geometry
- confidence: sure

## An empty imported box reserves a header that never draws
- where: packages/diagram/src/sequence/layout.ts:67 (sequenceLayout)
- scenario: Import a Mermaid sequence with a labeled box immediately followed by end and participants outside the box. The reader retains the empty box. Layout reserves a box inset and a full label row above every head, then skips the box because it has no heads. Removing the empty block removes the blank space and shrinks the imported page.
- evidence: read
- severity: low
- size: function
- cause: header sizing includes boxes that placement skips
- confidence: sure

## Resizing a rotated sequence moves the committed note away from its preview
- where: packages/diagram/src/sequence/commit.ts:96 (rebuild)
- scenario: Rotate a sequence 90 degrees, then use the Note tool to drag a note that makes the diagram taller. The preview projects the prospective note through the existing rotation frame. The rebuild keeps x and y but changes the height, moving the rotation center and hence the drawn origin. The committed note jumps away from its preview and existing parts move with it.
- evidence: read
- severity: medium
- size: function
- cause: size change moves the center-based transform pivot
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

<!-- done: 6 findings, files read: 8 -->
