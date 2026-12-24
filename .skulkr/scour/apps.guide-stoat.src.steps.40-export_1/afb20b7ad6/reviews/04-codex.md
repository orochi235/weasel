## Canceling a stencil drag with Escape can still insert the stencil
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:103 (StencilPalette)
- scenario: Drag a stencil beyond the threshold, return the pointer to its palette cell, press Escape while still holding the button, then release on the cell. Cancel clears the ghost and ends the carry, but only the carry's normal end suppresses the release click. The cell's click handler ingests the stencil even though the user canceled.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx
- size: function
- cause: canceled press loses click suppression
- confidence: likely

## A history replacement can leave the last-step readout describing the previous document
- where: apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx:17 (HistoryPanel)
- scenario: Draw a box, then open another document in Stoat. Replacing or clearing the history does not emit a history step, so the list can show the new document's history while Last step still reports Draw box from the previous document.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx
- size: function
- cause: readout only observes history steps
- confidence: likely

## Long box and group names push the page name out of the Boxes row
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:166 (.stoat-list-row)
- scenario: Group several labeled boxes and open the Boxes tab at the normal sidebar width. The generated Group (...) name exceeds the row width. The first flex child keeps its unwrapped minimum width and the ItemList clips the overflow, so the page name disappears instead of the node name truncating to leave space for it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.css
- size: line
- cause: flex label cannot shrink below its text width
- confidence: sure

## A second touch can overwrite or clear the first stencil drag's ghost
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:81 (press)
- scenario: On a touchscreen, drag one stencil with a finger, then drag a different stencil with a second finger. Both button-zero presses open independent carries, but their moves write the same ghost and either release clears it. The first drag can still drop a stencil while its preview has disappeared.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx
- size: function
- cause: independent pointer carries share one unowned preview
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
