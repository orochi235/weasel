## Canceling a color drag destroys undo or redo history
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:39 (BoxColorSlider)
- scenario: Undo an Add box, start dragging Start's color, then press Escape. The first drag input commits Color and replaces the existing redo stack. Cancel undoes Color and drops redo, so the undone box can no longer be restored. Likewise, at the 20-entry undo limit, the preview evicts the oldest entry and cancel cannot restore it. A canceled preview should preserve the history on both sides of the cursor.
- evidence: read
- severity: medium
- size: design
- cause: preview commits to bounded undo history
- confidence: sure

## A color drag cannot roll back after an intervening edit
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:46 (BoxColorSlider)
- scenario: While dragging Start's color with a pointer, use the keyboard or another pointer to toggle the backdrop lock. Canceling the slider now leaves the preview color applied because the lock entry is newest. Cancel should restore Start's prior fill while keeping the lock edit.
- evidence: read
- severity: low
- size: design
- cause: cancellation depends on the preview remaining the newest entry
- confidence: sure

## The first palette color cannot be chosen directly from an off-palette fill with the keyboard
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:14 (boxColorOf)
- scenario: Recolor the opening scene so Start gets Done's gradient, then focus the color thumb. Home and Left at the displayed minimum produce no change, and Right replaces the gradient with the second swatch. The user must first choose a different color to reach the first swatch.
- evidence: read
- severity: low
- size: function
- cause: off-palette fill and first palette color share the same slider value
- confidence: sure

## Toolbar zoom can move the view in the opposite direction
- where: apps/guide-stoat/src/steps/09-actions/commands.ts:27 (commandsOf)
- scenario: Use the canvas's built-in pinch zoom to go below 25%, then click Zoom out. The command clamps the result up to 25%, enlarging the scene. From above 400%, Zoom in similarly shrinks it. The canvas and toolbar should use compatible zoom limits so the buttons preserve their direction.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/Stoat.tsx
- size: function
- cause: canvas gestures and custom commands use different zoom clamps
- confidence: sure

## The sidebar overflows its own guide embed when widened
- where: apps/guide-stoat/src/steps/09-actions/Stoat.css:59 (.stoat-side)
- scenario: In the chapter's 832px-wide embed, widen the panels using the seam. At 480px, the sidebar and the nonshrinking 560px canvas alone take 1040px before padding or the seam. The right part of the panels goes outside the frame and the reader must scroll the whole embed horizontally to reach it. The resize interaction should keep the panels within the available body width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/Stoat.tsx
- size: design
- cause: sidebar resize bounds ignore the available frame width
- confidence: sure

## Files read
apps/guide-stoat/src/steps/09-actions/ActionButton.tsx
apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx
apps/guide-stoat/src/steps/09-actions/HistoryPanel.tsx
apps/guide-stoat/src/steps/09-actions/PageCaption.tsx
apps/guide-stoat/src/steps/09-actions/SelectionList.tsx
apps/guide-stoat/src/steps/09-actions/Stoat.css
apps/guide-stoat/src/steps/09-actions/Stoat.tsx
apps/guide-stoat/src/steps/09-actions/TreePanel.tsx
apps/guide-stoat/src/steps/09-actions/commands.ts
apps/guide-stoat/src/steps/09-actions/drawBox.ts
apps/guide-stoat/src/steps/09-actions/edits.ts
apps/guide-stoat/src/steps/09-actions/menus.ts
<!-- done: 5 findings, files read: 12 -->
