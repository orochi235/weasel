## Drawing a box ignores the group the canvas has entered
- where: apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter a group and draw a box inside it. The insert action resolves the active group through insertInto for its preview, but the custom commit supplies only the press point to insertSite, so the new box is a child of the page or root. The new box should be a child of the entered group when it admits insertion.
- evidence: read
- severity: medium
- size: function
- cause: custom commit omits container placement deps
- confidence: sure

## Long box and group names push the page name out of the Boxes list
- where: apps/guide-stoat/src/steps/32-editor/Stoat.css:180 (stoat-list-row)
- scenario: Edit a box label to a sentence or group several named boxes, then open Boxes at the normal sidebar width. The row inherits nowrap from ItemList and the name span keeps its intrinsic minimum width, so the clipped ItemList label hides the page name off the right edge. The name should truncate within the space left by the page column.
- evidence: read
- severity: medium
- size: line
- cause: flex name has no shrinkable minimum or own text clipping
- confidence: sure

## Canceling a stencil drag can still insert a stencil
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:100 (StencilPalette)
- scenario: Start dragging a stencil, bring the pointer back over its source cell, press Escape while holding the button, then release over the cell. The carry cancels and clears the ghost, but the down and up can still produce a click on the cell. Only onEnd arms click suppression, so onClick inserts a stencil at the center after cancellation.
- evidence: read
- severity: medium
- size: function
- cause: canceled drag has no click suppression on release
- confidence: likely

## The dispatch log shows records from the previously active canvas
- where: apps/guide-stoat/src/steps/32-editor/DispatchLog.tsx:73 (DispatchLog)
- scenario: Run several actions on the main canvas and activate the overview. The root registry follows the active canvas and the effect switches to the overview's trace, but the old rows remain. When the overview records an action, its rows are prepended to the main canvas's rows with no source labels. The log should show the current trace's records.
- evidence: read
- severity: low
- size: function
- cause: displayed records have no trace identity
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
