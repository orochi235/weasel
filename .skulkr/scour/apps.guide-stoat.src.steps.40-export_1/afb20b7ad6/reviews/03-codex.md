## Clearing history renders an empty entry label
- where: apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx:10 (describe)
- scenario: Add a box, then choose New. The history engine emits a clear step with no entries, so the readout becomes “Last step: clear: ”. A step without entries needs a standalone description.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional label separator
- confidence: sure

## Switching canvas scopes skips dispatches at the handoff
- where: apps/guide-stoat/src/steps/40-export/DispatchLog.tsx:79 (DispatchLog)
- scenario: With the main canvas active, press in the overview on a binding that resolves on that input. The root dep changes to the overview trace, but the React effect starts its cursor at the trace's current end. Any overview record already pushed by that input is skipped, even if the trace was recording in a dev build. Old main-canvas rows remain on screen.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cursor starts after unread entries on trace changes
- confidence: likely

## Long box labels push page names out of the Boxes list
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:166 (.stoat-list-row)
- scenario: Edit a box label to a long unbroken identifier, then open Boxes at the default or minimum sidebar width. The label's flex item keeps its min-content width, pushing the page name past the clipping ItemList label wrapper. The page name should remain readable and the long label should wrap or truncate within its share of the row.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flex child retains its automatic minimum width
- confidence: sure

## Ending one touch carry hides the ghost of a different live carry
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:84 (done in press)
- scenario: On a touchscreen, start dragging Note, then start dragging Risk with a second finger. When Note is released, its cleanup clears the shared ghost even if Risk is still held and was the most recent pointer to move. Risk stays live and can still drop, but its preview disappears until that finger moves again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ghost state has no carry owner
- confidence: sure

## Canceling a stencil drag can still insert the stencil as a click
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:100 (press)
- scenario: Press Note with a mouse, move past the drag threshold, return to the Note cell, press Escape while holding the button, then release there. Escape cancels the pointer session, so its release callback never arms click suppression. The browser can still click the cell because both endpoints are on it, and onClick ingests a Note despite the canceled drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the successful pointer-session release suppresses click activation
- confidence: likely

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
<!-- done: 5 findings, files read: 13 -->
