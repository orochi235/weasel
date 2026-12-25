## An earlier Open can replace a later document
- where: apps/guide-stoat/src/steps/23-containers/file.ts:24 (openFromFile)
- scenario: Choose a large Stoat file, then open a smaller file while the first file's text is still being read. The picker releases its gesture guard when it hands back a file. If the second read finishes first, the earlier Open can subsequently replace the newer scene, undo history, and status. Only the latest Open should publish its result.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts
- size: function
- cause: overlapping reads commit in completion order
- confidence: likely

## Deleting a lane box can make Add box reuse a surviving label
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:43 (addBox)
- scenario: Add two boxes, delete Box 1, and add another. The remaining count is one, so the new box also reads Box 2 and uses the same slot paint as the surviving Box 2.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: live box count used as a label sequence
- confidence: sure

## Drawing a box consumes a number in the Add box sequence
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:21 (addedBoxesOf)
- scenario: Use the Box tool once in the opening document, then choose Add box. The first added lane box is labeled Box 2 and gets the second paint because the unrelated Drawn box counts as a box made by Add box.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: provenance inferred by excluding only the opening IDs
- confidence: sure

## Add box stays enabled for a locked lane
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:31 (canAddBox)
- scenario: Lock the empty lane from the tree, then invoke Add box. The capacity check still enables the action and addBox calls scene.add under the locked lane. The scene rejects the insertion by throwing. The command should report that the lane is locked before attempting to insert.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: availability checks capacity but ignores the destination lock
- confidence: sure

## Duplicate can put a fifth box in a four-slot lane
- where: apps/guide-stoat/src/steps/23-containers/lane.ts:8 (LANE_LAYOUT)
- scenario: Fill the lane with Add box, select a child, and invoke Duplicate from Edit. Duplicate keeps the original parent and uses copyOps without calling canDropInto. The row arrangement supplies a fifth slot, so the copied box lands in a lane that refuses a fifth box by drag or Add box.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/duplicate.ts
- size: design
- cause: capacity enforced by individual entry points
- confidence: sure

## A Shift-click on a connection handle has no handler
- where: apps/guide-stoat/src/steps/23-containers/connect.ts:109 (connectContribution)
- scenario: Hold Shift to constrain a connection, press a handle, and release before crossing the drag threshold. The handle claims the press, the drag never starts, and the unmodified-only click binding fails to absorb the click. The dispatcher drops the claimed input and warns in development.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: click and drag bindings accept different modifiers
- confidence: sure

## Recolor includes locked boxes in its write batch
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:60 (recolor)
- scenario: Lock Work in the tree and choose Recolor. Recolor still builds a setData op for Work and sends it through the scene mutator, whose update refuses locked nodes. The command should handle the lock before constructing a rotation that requires changing Work.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts
- size: function
- cause: fill rotation ignores scene locks
- confidence: sure

## Start's color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:80 (setBoxColor)
- scenario: Lock Start using the tree and move its color slider. The setter checks only the role and calls scene.update, which throws for a locked node. The slider should refuse the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: color control and setter omit the lock check
- confidence: sure

## Files read

apps/guide-stoat/src/steps/23-containers/arrange.ts
apps/guide-stoat/src/steps/23-containers/centers.ts
apps/guide-stoat/src/steps/23-containers/commands.ts
apps/guide-stoat/src/steps/23-containers/connect.ts
apps/guide-stoat/src/steps/23-containers/document.ts
apps/guide-stoat/src/steps/23-containers/drawBox.ts
apps/guide-stoat/src/steps/23-containers/edits.ts
apps/guide-stoat/src/steps/23-containers/file.ts
apps/guide-stoat/src/steps/23-containers/handle.ts
apps/guide-stoat/src/steps/23-containers/lane.ts
apps/guide-stoat/src/steps/23-containers/menus.ts
apps/guide-stoat/src/steps/23-containers/pages.ts
apps/guide-stoat/src/steps/23-containers/paint.ts
apps/guide-stoat/src/steps/23-containers/prefs.ts
apps/guide-stoat/src/steps/23-containers/preset.ts
apps/guide-stoat/src/steps/23-containers/properties.ts
apps/guide-stoat/src/steps/23-containers/rulers.ts
apps/guide-stoat/src/steps/23-containers/tools.ts

<!-- done: 8 findings, files read: 18 -->
