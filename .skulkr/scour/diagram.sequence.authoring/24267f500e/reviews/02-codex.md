## An endpoint preview reverses which end carries the arrowhead after the pointer crosses the fixed end
- where: packages/diagram/src/sequence/actions.ts:104 (previewOf)
- scenario: Reconnect the destination of a rightward call by dragging it left past the sender. The preview shrinks and expands the bounding box, but the rightward path from specs.ts still points at the fixed sender. The released message points left toward the dragged destination.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview retains the original path orientation
- confidence: sure

## Self-message endpoint drags leave the preview stationary
- where: packages/diagram/src/sequence/actions.ts:100 (previewOf)
- scenario: Drag the destination handle of a self-message onto the next participant. The layer exposes that handle and release reconnects it, but throughout the drag the loop keeps its original pose. The preview should show the dragged endpoint moving.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loop geometry bypasses endpoint preview
- confidence: sure

## A lost message's cross stays at the old destination while it is dragged
- where: packages/diagram/src/sequence/actions.ts:100 (previewOf)
- scenario: Drag the destination of a lost message. The segment follows the pointer, but the separate message cross drawn by specs.ts stays behind until release. The cross should follow the moving endpoint with the line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint preview only updates the main path node
- confidence: sure

## Releasing an edit drag can overwrite changes made after the press
- where: packages/diagram/src/sequence/actions.ts:139 (createSequenceDragAction)
- scenario: Start dragging a message in a host that applies scene edits from another control or a collaborator. Change a participant's label before releasing. The drag commits a replacement based on the press snapshot and restores the old label. The label edit should survive or the stale drag should be discarded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commits the press snapshot without checking the current root
- confidence: sure

## Sequence authoring reads rotated roots as unrotated rectangles
- where: packages/diagram/src/sequence/authorPlace.ts:22 (sequenceAt)
- scenario: Rotate a sequence through its containing group, then click a visible lifeline to place a note or participant. The hit test subtracts the origin and tests against unrotated dimensions, and the drag lookup uses the same translation-only conversion. A click can miss the sequence or resolve to the wrong row and column. Placement should use the inverse of the rendered transform.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/layer.ts, packages/diagram/src/sequence/authorDrags.ts
- size: design
- cause: local coordinates ignore rotation
- confidence: sure

## Drawing a new row can overwrite changes made during the drag
- where: packages/diagram/src/sequence/authorDrags.ts:47 (authorDrag)
- scenario: Start drawing a message, change a participant label via a host update, then release. The destination is found in the current sequence, but insertion and replacement use the old data and restore the old label. The update should survive or the drag should be discarded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current geometry is combined with stale edit data
- confidence: sure

## A same-lifeline note drag previews an over-note even when it will place a side note
- where: packages/diagram/src/sequence/authorDrags.ts:123 (createDrawNoteAction)
- scenario: Start dragging on a lifeline and release more than 20 units to its right while it is still the nearest lifeline. The preview is centered on the lifeline, but noteAt commits a note entirely to its right. The preview should show the chosen side before release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlay ignores the side selected by noteAt
- confidence: sure

## Duplicate mark references can delete an unselected message
- where: packages/diagram/src/sequence/authorSteps.ts:167 (removeMarks)
- scenario: Given steps [activate A, message A to B], call removeMarks with the activation's place twice, for example by combining two lists of mark references. Both references pass validation against the original activation. The first removal shifts the message to index 0 and the second removes it. The marked activation should be the only deletion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: repeated original indices are applied to the shortened list
- confidence: sure

## Lifeline marks sharing a row make later insertion slots unreachable
- where: packages/diagram/src/sequence/authorPlace.ts:58 (slotNear)
- scenario: Add an activation just after a message at the end of a sequence, then use the Message tool to draw the next message there. The activation does not advance the layout cursor, so the slots before and after it share a y coordinate. Nearest-slot lookup always picks the first, even below the row, so the new message cannot be inserted after the activation at that end of the sequence. The two ordered insertion positions need to be reachable.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rows.ts, packages/diagram/src/sequence/actions.ts
- size: design
- cause: distinct step boundaries share a single pointer coordinate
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
