## Canceling a stencil drag can still insert the stencil
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:100 (StencilPalette)
- scenario: Drag Note past the threshold, press Escape while holding the pointer, then return to the Note cell and release there. Escape ends the pointer session and clears the ghost, but the press and release on the same cell can still generate a click. The cell inserts Note into the main canvas. A canceled drag should insert nothing.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: click suppression only on successful session termination
- confidence: likely

## Releasing a second touch removes the first touch's stencil preview
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:86 (StencilPalette)
- scenario: Drag Note with one finger and hold it still over the canvas. With a second finger, tap Risk on the palette. Both presses can open a session because the primary-button check accepts both touch pointers and sessions track pointer IDs independently. The second finger's release clears the shared ghost. Note's drag is still active and can still drop, but its preview is gone until the first finger moves again.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: independent carries share an unowned ghost
- confidence: sure

## The dispatch log misses inputs made while switching canvases
- where: apps/guide-stoat/src/steps/32-editor/DispatchLog.tsx:79 (DispatchLog)
- scenario: With the main canvas active, wheel over the overview to zoom it. Wheel dispatch activates the overview and resolves the binding in the same input handler. The log's subscription moves to the overview in a React effect, after that dispatch. In a development build the new subscription skips the buffered wheel record by starting at the trace tail. In a production build the overview has no watcher yet, so the record can be absent altogether. The log still shows earlier main-canvas records, but omits the zoom that just ran.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: design
- cause: trace subscription follows active scope after dispatch
- confidence: sure

## Long box names push the page name outside the visible row
- where: apps/guide-stoat/src/steps/32-editor/Stoat.css:180 (.stoat-list-row)
- scenario: Edit a box label to a full sentence, then view the Boxes tab with the sidebar at its usual width. ItemList makes the label nowrap and clips overflow. The nested flex item's automatic minimum width keeps the entire box name on one line, pushing the page name past the clip edge. The box name should shorten within the available space so the page name remains readable.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: flex label cannot shrink inside the clipped row
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/ActionButton.tsx
apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
apps/guide-stoat/src/steps/32-editor/CommandDialogs.tsx
apps/guide-stoat/src/steps/32-editor/DispatchLog.tsx
apps/guide-stoat/src/steps/32-editor/GridField.tsx
apps/guide-stoat/src/steps/32-editor/HistoryPanel.tsx
apps/guide-stoat/src/steps/32-editor/Panels.tsx
apps/guide-stoat/src/steps/32-editor/SelectionList.tsx
apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
apps/guide-stoat/src/steps/32-editor/Stoat.css

<!-- done: 4 findings, files read: 10 -->
