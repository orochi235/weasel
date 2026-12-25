## The overview bypasses Stoat's minimum box resize
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:313 (StoatEditor)
- scenario: Resize the same selected box below 60 × 40 in the overview and the main canvas. The main canvas clamps it through DRAG_OPTIONS, but the editable overview shares the scene and omits that configuration.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: resize options passed to only one canvas
- confidence: sure

## Connect snaps to boxes hidden by the tree
- where: apps/guide-stoat/src/steps/40-export/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work with the Tree panel and drag a connection near its former center. The source still submits its center because renderOrderNodes and the snap session's drawnBox lookup include hidden nodes. The preview can snap to empty space and the drop picker cannot resolve that hidden box. Hidden boxes should offer no targets.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing effective visibility check
- confidence: sure

## A non-box hit blocks a connection to a box beneath it
- where: apps/guide-stoat/src/steps/40-export/connect.ts:62 (boxAt)
- scenario: Place a pasted image over part of a box and release a connection where both are hit, such as after the drag snaps to the box center under the image. The top hit is an image and the action gives up without looking for the topmost eligible box, even though the preview offers its center.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/centers.ts
- size: function
- cause: target filter applied after single-best picking
- confidence: sure

## Add box attempts to write into a locked lane
- where: apps/guide-stoat/src/steps/40-export/edits.ts:32 (canAddBox)
- scenario: Lock the opening lane or its layer in the Tree panel while the lane still has a free slot, then invoke Add box. The action is enabled by the slot count and scene.add throws when it checks the locked parent or layer. The action should refuse with a lock reason.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: missing effective lock check
- confidence: sure

## The Start color slider attempts to update a locked box
- where: apps/guide-stoat/src/steps/40-export/edits.ts:79 (setBoxColor)
- scenario: Lock Start in the Tree panel, then move Start's color slider. Its onInput calls setBoxColor, which checks the role and calls scene.update. The scene refuses the locked write by throwing through the slider handler. The control should disable edits while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/toolbars.tsx
- size: function
- cause: direct slider write omits lock check
- confidence: sure

## Recolor remains enabled when a locked box makes the batch fail
- where: apps/guide-stoat/src/steps/40-export/commands.ts:82 (useCommands)
- scenario: Lock Work in the Tree panel and invoke Recolor. The command still invokes recolor, which queues a setData op for Work along with all other boxes. The adapter routes the write through scene.update, which refuses it, so the requested rotation cannot complete. The command should report that the rotation is unavailable while a participating box is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: function
- cause: no lock eligibility check for the batch
- confidence: sure

## Opening labels keep their original layout box after a resize
- where: apps/guide-stoat/src/steps/40-export/document.ts:50 (label)
- scenario: Widen Start from 120 to 240 world units with its right handle. The label is an independent child mark with a fixed 120 × 80 pose, and resizing the parent mark writes the parent's pose only. Start stays centered around the old 120-unit span instead of the resized box. Add box creates the same fixed-size label.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts, apps/guide-stoat/src/steps/40-export/BoxInsert.tsx, apps/guide-stoat/src/steps/40-export/label.ts
- size: design
- cause: label geometry stored independently of parent dimensions
- confidence: sure

## Style offers edits that a locked selection will refuse
- where: apps/guide-stoat/src/steps/40-export/StylePanel.tsx:31 (PaintRow)
- scenario: Select Start and Work, then lock Work in the Tree without deselecting it. Both paint fields still look editable and send both IDs. The paint action rejects a locked target, and useActionEdit leaves the original value in place. The fields should expose the refusal before accepting a color edit.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: field availability ignores action eligibility
- confidence: likely

## A successful paste leaves the previous paste warning visible
- where: apps/guide-stoat/src/steps/40-export/clipboard.ts:38 (useStoatClipboard)
- scenario: Copy a link without its endpoints and paste it, then copy and paste a complete box. The second paste succeeds but the file status still reports an omission from the first paste. The clipboard hook wires only onPasteOmitted, which is called only for a nonempty list, so a successful paste never clears or replaces that warning.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: omission status has no success update
- confidence: sure

## Clicking a connection handle with a snap modifier leaves the claimed press unhandled
- where: apps/guide-stoat/src/steps/40-export/connect.ts:120 (connectContribution)
- scenario: Hold Shift or Ctrl and press and release a connection handle without moving past the drag threshold. The handle claims the press. The drag binding accepts the snap modifiers, but the click binding accepts only an unmodified press, so the click is dropped and the development warning that the grab action is meant to prevent can fire.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: inconsistent modifier matching on a claimed handle
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/Stoat.tsx
apps/guide-stoat/src/steps/40-export/StylePanel.tsx
apps/guide-stoat/src/steps/40-export/TreePanel.tsx
apps/guide-stoat/src/steps/40-export/arrange.ts
apps/guide-stoat/src/steps/40-export/centers.ts
apps/guide-stoat/src/steps/40-export/clipboard.ts
apps/guide-stoat/src/steps/40-export/commands.ts
apps/guide-stoat/src/steps/40-export/connect.ts
apps/guide-stoat/src/steps/40-export/cursors.ts
apps/guide-stoat/src/steps/40-export/document.ts
apps/guide-stoat/src/steps/40-export/drawBox.ts
apps/guide-stoat/src/steps/40-export/edits.ts

<!-- done: 10 findings, files read: 12 -->
