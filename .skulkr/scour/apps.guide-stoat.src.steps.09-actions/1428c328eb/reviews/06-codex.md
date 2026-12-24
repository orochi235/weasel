## Canceling a color drag leaves the original redo step off the active history
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:42 (BoxColorSlider)
- scenario: Add a box, undo it, drag Start's color, then press Escape. The first preview diverts the existing redo entry when it records Color. Cancel undoes Color and drops its redo entry, leaving the original Add box unavailable through the Redo button or history list. Cancel should preserve the redo path that was active before the drag.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: design
- cause: preview recorded directly in scene history
- confidence: sure

## Canceling a color drag at the history limit permanently loses the oldest undo step
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:42 (BoxColorSlider)
- scenario: Fill the 20-entry undo history with nudges, drag the color slider, and press Escape. Recording the preview evicts the oldest nudge. Cancel removes Color and leaves only 19 of the original entries, so the oldest nudge can no longer be undone. A canceled drag should preserve the prior history.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: design
- cause: preview consumes a bounded undo slot
- confidence: sure

## Locking Start during a color drag makes its canceled preview permanent
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:48 (BoxColorSlider)
- scenario: Drag Start's color and use the Paint order lock control while the drag is still active, for example with a second pointer. The lock records a newer entry and disables the slider. When Slider cancels the now-refused edit, neither its rollback input nor the cancellation handler restores the original fill. The lock should be kept and the uncommitted fill should be rolled back.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: design
- cause: cancellation requires the preview to be newest
- confidence: sure

## Home cannot pick blue from a fill outside the palette
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:14 (boxColorOf)
- scenario: Use Recolor on the opening scene so Start receives Done's gradient, then focus the color slider and press Home. The slider already receives value 0 for the gradient, and its keyboard handler emits input only when the numeric value changes. Home leaves the gradient in place even though the first palette choice is blue. Selecting that choice should apply blue without first selecting another color.
- evidence: read
- severity: low
- size: function
- cause: out-of-palette fill shares the first choice's value
- confidence: sure

## Widening the sidebar pushes its controls outside the chapter embed
- where: apps/guide-stoat/src/steps/09-actions/Stoat.css:22 (.stoat-stage)
- scenario: In the documented 832px-wide chapter embed, widen the panels toward 480px. The stage keeps its 560px width and the sidebar also refuses to shrink. Once the em-sized gap from the auto margin is exhausted, the seam stops moving left and the right side of the panels spills past the frame, requiring horizontal scrolling to reach controls there. Resizing should allocate width within the frame and keep the panel controls in view.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/Stoat.tsx
- size: design
- cause: fixed-width canvas and unrestricted nonshrinking sidebar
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
