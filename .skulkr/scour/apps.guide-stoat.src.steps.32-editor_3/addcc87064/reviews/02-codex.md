## Drawing a box advances the Add box label and color sequence
- where: apps/guide-stoat/src/steps/32-editor/edits.ts:22 (addedBoxesOf)
- scenario: Draw a box with the Box tool, then run Add box for the first time. The lane gets Box 2 in the second slot color because the count includes the independently drawn box. The first box made by Add box should use its first label and color.
- evidence: read
- severity: low
- size: function
- cause: counts every nonstarter box as an Add box result
- confidence: sure

## A link points backwards when its boxes partially overlap
- where: apps/guide-stoat/src/steps/32-editor/link.ts:30 (endsOf)
- scenario: Connect two 120-wide boxes side by side, then move the target until its center is 90 units to the right of the source center at the same height. Both centers remain outside the opposite box. The source endpoint is 60 units right of its center and the target endpoint is only 30 units right, so the arrow points left through the overlap. There is no exposed segment between the facing edges to draw.
- evidence: read
- severity: medium
- size: function
- cause: clips each endpoint independently without checking their order
- confidence: sure

## Add box is enabled when the lane is locked
- where: apps/guide-stoat/src/steps/32-editor/edits.ts:35 (canAddBox)
- scenario: Lock the lane in the Paint order tab while it has a free slot, then press B. The action is enabled and calls scene.add under a locked parent, which the scene rejects with an exception. The action should report that the lane is locked.
- evidence: read
- severity: medium
- size: line
- cause: eligibility checks capacity but ignores the parent's lock
- confidence: sure

## A locked box prevents Recolor from repainting unlocked boxes
- where: apps/guide-stoat/src/steps/32-editor/edits.ts:60 (recolor)
- scenario: Lock one box in Paint order and run Edit → Recolor. The batch includes a write to that box, which scene.update refuses. The batch cannot recolor the editable boxes. Recolor should rotate the fills of the editable boxes and preserve the locked box.
- evidence: read
- severity: medium
- size: line
- cause: recolor includes locked nodes in the mutation batch
- confidence: sure

## The history slider sends edits to missing or locked boxes
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:98 (HistoryBar)
- scenario: Delete Start or lock Start in Paint order, then drag Start's color. In the first case the enabled control cannot change anything. In the second it calls scene.update through setBoxColor, which refuses the locked write by throwing. The control should be unavailable in either state.
- evidence: read
- severity: medium
- size: line
- cause: slider editability ignores the target's existence and lock
- confidence: sure

## Canceling a color drag can replace Start's original fill
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:90 (HistoryBar)
- scenario: Paint Start a custom color outside the slider palette, drag Start's color, and cancel the drag. The slider restores the starting thumb value through onInput, but the starting index was clamped to zero. It writes palette blue instead of restoring the custom fill. Cancel should restore the exact fill before the drag.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: function
- cause: rollback uses the lossy display value as the original fill
- confidence: sure

## A canceled color drag leaves its history entry open for the next drag
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:103 (HistoryBar)
- scenario: Drag the color slider, cancel it, then immediately drag it again. The slider sends the old value via onInput and skips onChange on cancellation. Both writes use the same coalesce key and cancellation never seals the entry, so the next drag can fold into the canceled drag's history. Cancellation should end the history transaction.
- evidence: read
- severity: low
- size: function
- cause: only successful slider edits seal history
- confidence: likely

## A slow Open can overwrite a newer document
- where: apps/guide-stoat/src/steps/32-editor/file.ts:35 (openFromFile)
- scenario: Choose a large saved scene and invoke New while file.text() is pending. Once the read finishes, Open loads the older request into the shared scene and reports it as the current document, replacing the newer New result. A superseded Open should leave the newer document in place.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/commands.ts
- size: function
- cause: asynchronous file load commits without checking request ownership
- confidence: likely

## Files read

apps/guide-stoat/src/steps/32-editor/edits.ts
apps/guide-stoat/src/steps/32-editor/file.ts
apps/guide-stoat/src/steps/32-editor/fonts.ts
apps/guide-stoat/src/steps/32-editor/handle.ts
apps/guide-stoat/src/steps/32-editor/label.ts
apps/guide-stoat/src/steps/32-editor/lane.ts
apps/guide-stoat/src/steps/32-editor/link.ts
apps/guide-stoat/src/steps/32-editor/menus.ts
apps/guide-stoat/src/steps/32-editor/paint.ts
apps/guide-stoat/src/steps/32-editor/prefs.ts
apps/guide-stoat/src/steps/32-editor/preset.ts
apps/guide-stoat/src/steps/32-editor/properties.ts
apps/guide-stoat/src/steps/32-editor/rulers.ts
apps/guide-stoat/src/steps/32-editor/shell.ts
apps/guide-stoat/src/steps/32-editor/stencilDrop.ts
apps/guide-stoat/src/steps/32-editor/stencilHandler.ts
apps/guide-stoat/src/steps/32-editor/stencils.ts
apps/guide-stoat/src/steps/32-editor/theme.ts
apps/guide-stoat/src/steps/32-editor/toolbars.tsx
apps/guide-stoat/src/steps/32-editor/tools.ts
<!-- done: 8 findings, files read: 20 -->
