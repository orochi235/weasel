## Ending a second stencil press hides the ghost of a drag still in progress
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:82 (press)
- scenario: Drag a stencil with one finger, hold it still, then tap another stencil with a second finger. Both primary-button touch presses start separate carries. Ending the tap clears the first carry's ghost even though moving or dropping the first finger still works. The active drag's ghost should stay visible.
- evidence: read
- severity: low
- size: function
- cause: shared ghost cleared by any carry
- confidence: sure

## Long box names push the page name out of its row
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:166 (.stoat-list-row)
- scenario: Give a box a long label or group several named boxes, then open Boxes in the default-width sidebar. The two flex items retain their no-wrap minimum widths, so the outer ItemList label clips the page name and cuts the box name without an ellipsis. The row should keep the page visible and truncate the box name within its space.
- evidence: read
- severity: low
- size: line
- cause: flex children retain intrinsic minimum widths
- confidence: sure

## Releasing over the stencil after Escape can still insert a box
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:100 (press)
- scenario: Start dragging a stencil with the mouse, return over its row, press Escape while still holding the mouse button, then release there. Escape cancels the carry and releases capture. The pointer still went down and up in the same row, so the browser can deliver a click there. The cancel callback only clears the ghost, and the row's click handler then inserts a box in the main canvas. Canceling should leave the document unchanged.
- evidence: read
- severity: medium
- size: function
- cause: canceled press still eligible for click activation
- confidence: likely

## New document keeps the previous document's last history step on screen
- where: apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx:17 (HistoryPanel)
- scenario: Draw a box, undo it, then choose New. The scene loads a new document in place and clears its history. The panel reads the cleared entries, but its state still renders “Last step: undo: Draw box” beside the fresh history. The last-step readout should reset when the document changes.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/Panels.tsx, apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: last-step lifetime follows component rather than document
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/ActionButton.tsx
apps/guide-stoat/src/steps/40-export/BoxInsert.tsx
apps/guide-stoat/src/steps/40-export/CommandDialogs.tsx
apps/guide-stoat/src/steps/40-export/DispatchLog.tsx
apps/guide-stoat/src/steps/40-export/FrameReadout.tsx
apps/guide-stoat/src/steps/40-export/GridField.tsx
apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx
apps/guide-stoat/src/steps/40-export/Inspector.css
apps/guide-stoat/src/steps/40-export/Inspector.tsx
apps/guide-stoat/src/steps/40-export/Panels.tsx
apps/guide-stoat/src/steps/40-export/SelectionList.tsx
apps/guide-stoat/src/steps/40-export/StencilPalette.tsx
apps/guide-stoat/src/steps/40-export/Stoat.css
<!-- done: 4 findings, files read: 13 -->
