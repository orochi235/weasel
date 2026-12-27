## A message can move a created participant's head back to the top
- where: packages/diagram/src/sequence/edit.ts:110 (moveStep)
- scenario: Create B halfway down a sequence, then drag a message involving B above the create row. The move succeeds and createdHeads treats the create as ineffective, so B appears at the top and the create becomes invisible. Reconnecting an earlier message to B at line 166 has the same effect. The edit should enforce the create ordering that mark insertion enforces.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/columns.ts
- size: function
- cause: edit skips create ordering validation
- confidence: sure

## A side note can cover its own participant's active bar
- where: packages/diagram/src/sequence/columns.ts:46 (noteNeeds)
- scenario: Leave four nested activations open on A and place a short note to its right. The innermost bar reaches 20 units to the right of A, while the note starts only 15 units from A and paints over the bar. The note should clear the active stack, with room reserved on that side.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rows.ts
- size: function
- cause: side-note spacing assumes one activation
- confidence: sure

## Rebuilding a sequence clears visibility overrides on its parts
- where: packages/diagram/src/sequence/commit.ts:93 (rebuild)
- scenario: Hide a generated note part in the scene, then edit a different participant's label or redraw on a theme change. Rebuild deletes and re-adds the note under the same ID with the default visibility, so the hidden note reappears. A stable part's visibility should survive a rebuild.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement specs omit existing node state
- confidence: sure

## Redo restores a blank head label after the text edit rejected it
- where: packages/diagram/src/sequence/commit.ts:174 (foldSequenceText)
- scenario: Clear the text on a participant whose head already displays its ID. The fold undoes the temporary part edit and correctly restores the ID, but that temporary edit is now redoable. Redo blanks the rendered head without changing the sequence data. Rejecting the edit should leave no redo entry for the temporary write.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/textEdit.ts, packages/text-tools/src/editor/useSceneTextEdit.ts
- size: design
- cause: undo used to discard an intermediate write
- confidence: sure

## Editing a sequence can delete another scene node that depends on a retained part
- where: packages/diagram/src/sequence/commit.ts:93 (rebuild)
- scenario: Attach a scene connector with a pose dependency on a sequence head, then edit that head's label. Scene removal cascades to the connector when rebuild removes the old head. Rebuild adds the head back under the same ID but the connector is gone. A label edit should keep dependents of a retained head intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destructive removal of retained scene IDs
- confidence: sure

## Hidden sequence parts still intercept pointer presses
- where: packages/diagram/src/sequence/layer.ts:119 (regionsOf)
- scenario: Hide a note child while its sequence root remains visible, then press where the note used to be. The layer emits the same exclusive note region from the stored geometry, so the invisible note still intercepts the press and can be dragged. The region should follow the part's visibility.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility checked only for the root
- confidence: sure

## Scrolling a containing frame leaves sequence hit regions at document positions
- where: packages/diagram/src/sequence/layer.ts:69 (collectSequences)
- scenario: Put a sequence inside a scrollable scene container and scroll it. The heads and messages move with the scrolled content, but the layer computes their origins through worldPoses in document mode, whose poses omit the scroll offset. On an unrotated sequence the transform of the chrome box is identity, so converting the old origin through that transform cannot restore the scroll offset. The grips should follow the drawn parts and interpret drops in the same frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document pose used for onscreen affordances
- confidence: sure

## An empty participant box shifts the whole sequence despite drawing no box
- where: packages/diagram/src/sequence/layout.ts:67 (sequenceLayout)
- scenario: Pass SequenceData with a box whose members array is empty, as a caller building a container before assigning participants can do. Layout emits no box, but reserves padding and the full height of its label above the first head. Adding a multiline title to the empty box moves every row while drawing no title. Only boxes with a drawable span should reserve this space.
- evidence: read
- severity: low
- fix:
- size: line
- cause: header space measured before filtering undrawable boxes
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

<!-- done: 8 findings, files read: 8 -->
