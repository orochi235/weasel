## Canceling a color drag destroys existing redo history
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:40 (BoxColorSlider)
- scenario: Add a box, undo it, drag Start's color, then press Escape. The fill is restored but Add box can no longer be redone. Cancel should restore the history available before the drag. The first live Color batch retires the redo stack, and cancel undoes and drops only the resulting Color entry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: design
- cause: preview recorded as a history edit
- confidence: sure

## Canceling a color drag can evict an older undo entry
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:40 (BoxColorSlider)
- scenario: Fill Stoat's 20-entry undo history with edits, then drag Start's color and press Escape. Recording the drag evicts the oldest entry immediately. Cancel removes Color and leaves only 19 of the original entries, although the canceled drag should leave all 20 available.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: design
- cause: preview counted against the undo limit
- confidence: sure

## Widening the sidebar pushes its controls outside the chapter frame
- where: apps/guide-stoat/src/steps/09-actions/Stoat.css:59 (.stoat-side)
- scenario: Open Actions in a 900 px wide frame and press End on Resize panels. The sidebar requests 480 px alongside a 560 px canvas, plus the seam and padding. Both columns forbid shrinking, so the sidebar extends beyond the frame and requires horizontal scrolling to reach its right edge. The resize limit should fit the space beside the canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/Stoat.tsx
- size: function
- cause: sidebar width limit ignores available space
- confidence: sure

## Locking Start during a color drag leaves the canceled color applied
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:47 (BoxColorSlider)
- scenario: With a touch drag on Start's color past its starting value, use another input to lock Start in Paint order. Slider cancels when held, but the lock is now the newest history entry. The guard rejects the rollback input and skips undo in onCancel, leaving the preview color and its history entry. The lock should remain while the drag's color is reverted.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: design
- cause: rollback requires the preview entry to be newest
- confidence: likely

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

<!-- done: 4 findings, files read: 12 -->
