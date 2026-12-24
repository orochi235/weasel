## Cancelling a stencil drag can insert the stencil
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:102 (StencilPalette.press)
- scenario: Press a stencil, move past the drag threshold while still within its cell, press Escape, then release over the same cell. Escape cancels the carry and clears its ghost, but the subsequent click still calls add and inserts the stencil into the canvas. The cancelled gesture should insert nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression only runs on pointer end, while Escape takes the cancellation path
- confidence: sure

## Drawing a box inside an entered group inserts it beside the group
- where: apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx:31 (BoxInsert.commit)
- scenario: Double-click the existing group with the Select tool, switch to the Box tool, and draw within the entered group. The insert action uses the entered container for its live parent, but BoxInsert resolves the commit using only the start point. The new box becomes a child of the page and stays behind when the group moves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit omits the insertInto and canDropInto dependencies when resolving the insertion site
- confidence: likely

## Long box names hide the page column in the Boxes tab
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:176 (.stoat-list-row)
- scenario: Give a box a label wider than the sidebar, then open the Boxes tab. The ItemList supplies nowrap, the first flex child keeps its minimum content width, and the list clips overflow. The page name is pushed entirely outside the row, although the list is meant to show which page each box is on.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the name flex item cannot shrink or truncate independently of the page name
- confidence: sure

## Ending one stencil drag hides the ghost of another active drag
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:85 (StencilPalette.press)
- scenario: On a touchscreen, drag two stencils with two fingers. Each primary-button touch opens its own pointer session. Move the second finger so its stencil becomes the visible ghost, hold it still, then lift the first finger. The first session's cleanup clears the second session's ghost even though the second stencil is still being carried and can still be dropped.
- evidence: read
- severity: low
- fix:
- size: function
- cause: multiple pointer sessions share a ghost slot with unconditional cleanup
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/ActionButton.tsx
apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx
apps/guide-stoat/src/steps/30-kit/CommandDialogs.tsx
apps/guide-stoat/src/steps/30-kit/DispatchLog.tsx
apps/guide-stoat/src/steps/30-kit/GridField.tsx
apps/guide-stoat/src/steps/30-kit/HistoryPanel.tsx
apps/guide-stoat/src/steps/30-kit/PageCaption.tsx
apps/guide-stoat/src/steps/30-kit/Panels.tsx
apps/guide-stoat/src/steps/30-kit/Preferences.tsx
apps/guide-stoat/src/steps/30-kit/SelectionList.tsx
apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx
apps/guide-stoat/src/steps/30-kit/Stoat.css

<!-- done: 4 findings, files read: 12 -->
