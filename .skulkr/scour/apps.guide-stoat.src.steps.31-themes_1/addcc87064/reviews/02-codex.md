## Returning to a canvas can permanently skip its latest dispatch
- where: apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx:79 (DispatchLog)
- scenario: Use the main canvas, interact with the overview, then press in the main canvas again. The root dep lookup follows the active scope. A matching dispatch recorded before the effect attaches to the newly active trace is skipped because the effect starts at the trace's current cursor. It should consume unread records from that trace, including the dispatch that accompanied the switch when available.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cursor reset to the tail on trace changes
- confidence: likely

## Long box and group names hide the row's page name
- where: apps/guide-stoat/src/steps/31-themes/Stoat.css:187 (.stoat-list-row)
- scenario: Narrow the sidebar to its supported 200px minimum and inspect a group with several named children in Boxes. ItemList gives the label inherited nowrap and clips overflow. The two flex children keep their intrinsic minimum widths, so the long group name pushes the page name beyond the clipping edge. The box or group name should yield space to the page name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flex item's automatic minimum width plus inherited nowrap
- confidence: sure

## Canceling a stencil carry can still insert a box
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:100 (press)
- scenario: Start dragging a stencil past slop, move back onto its row, press Escape while still holding the button, and release on the row. Cancellation clears the ghost and releases capture, but a click on the original row still calls add. Escape should cancel the entire interaction without inserting a box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression runs only on normal carry completion
- confidence: likely

## Page captions can extend from the paper into the workspace
- where: apps/guide-stoat/src/steps/31-themes/PageCaption.tsx:11 (PageCaption)
- scenario: Zoom out on a page with a long name until the projected paper is narrower than its caption. The caption keeps its fixed CSS text size and the stage clips only to the canvas rectangle, so the text spills into the workspace or onto a neighboring page. Its visible area should stay within the projected paper.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.css
- size: function
- cause: caption uses the projected origin without projected page bounds
- confidence: likely

## Files read

apps/guide-stoat/src/steps/31-themes/ActionButton.tsx
apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
apps/guide-stoat/src/steps/31-themes/CommandDialogs.tsx
apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx
apps/guide-stoat/src/steps/31-themes/GridField.tsx
apps/guide-stoat/src/steps/31-themes/HistoryPanel.tsx
apps/guide-stoat/src/steps/31-themes/PageCaption.tsx
apps/guide-stoat/src/steps/31-themes/Panels.tsx
apps/guide-stoat/src/steps/31-themes/Preferences.tsx
apps/guide-stoat/src/steps/31-themes/SelectionList.tsx
apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
apps/guide-stoat/src/steps/31-themes/Stoat.css
<!-- done: 4 findings, files read: 12 -->
