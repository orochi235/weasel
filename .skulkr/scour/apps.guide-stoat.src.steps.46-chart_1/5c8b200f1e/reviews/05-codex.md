## Drawing a box ignores the group entered on the canvas
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the starter group and draw a box. The insert action resolves its parent with the entered group, but the custom commit resolves the site from the drag point alone and inserts under the page. Moving the group then leaves the new box behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit omits the entered-group insert context
- confidence: sure

## Add chart stays enabled on a locked page and its insert throws
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:72 (useCommands)
- scenario: In Paint order, lock the page in view or the boxes layer, then run Add chart. The enabled check sees a page and allows the command, but addChart calls scene.add under the locked container or onto the locked layer, which throws. The command should refuse with a locked reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: availability checks page presence only
- confidence: sure

## Add box stays enabled for a locked lane
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:184 (StoatEditor)
- scenario: Lock the starter lane in Paint order while it has a free slot, then press B. canAddBox approves the action, and addBox calls scene.add under the locked lane, which throws. The action should refuse before attempting the insert.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/edits.ts
- size: function
- cause: lane capacity check omits effective lock
- confidence: sure

## Hidden boxes attract the connection endpoint
- where: apps/guide-stoat/src/steps/46-chart/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide a box in Paint order, then drag a connector near its former center. Render order still includes the hidden node and the drawn-box lookup still computes its geometry, so the endpoint can snap to empty space where the drop cannot pick a box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: geometry lookup is used without an effective visibility check
- confidence: sure

## Canceling a stencil drag can still insert a box
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:100 (StencilPalette)
- scenario: Press Note, move beyond the drag threshold, return to Note while holding the mouse, press Escape, then release on Note. Cancellation clears the ghost and releases capture, but the same-row down and up can still produce a click. The unconditional click handler inserts a Note in the main canvas after the user canceled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression only arms on successful pointer-session end
- confidence: likely

## Ending either touch carry clears the other carry's ghost
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:84 (StencilPalette)
- scenario: Start dragging Note with one finger, then drag Risk with another and lift the first finger while holding the second still. Both touch pointer IDs can open carries, but either completion clears the single ghost. The second carry remains live and can drop without its preview.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared ghost has no pointer owner
- confidence: sure

## New documents show a last history step from the previous document
- where: apps/guide-stoat/src/steps/46-chart/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Draw a box, undo it, and choose New. The scene loads in place and clears its history, while the panel retains its observed undo label. The new document shows Start of history beside the old document's last step.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/Stoat.tsx, apps/guide-stoat/src/steps/46-chart/Panels.tsx
- size: function
- cause: last-step state follows scene identity across document replacement
- confidence: sure

## The 100% zoom command moves the camera off the current page
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:86 (useCommands)
- scenario: Go to page two and choose View > 100%. HOME_VIEW sets both scale and translation, so the view returns to the world origin and the user loses the page they were inspecting. Changing magnification should retain the current zoom anchor, as the adjacent zoom commands do.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: actual size assigns the home camera
- confidence: sure

## Files read

apps/guide-stoat/src/steps/46-chart/ActionButton.tsx
apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx
apps/guide-stoat/src/steps/46-chart/CommandDialogs.tsx
apps/guide-stoat/src/steps/46-chart/DispatchLog.tsx
apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx
apps/guide-stoat/src/steps/46-chart/GridField.tsx
apps/guide-stoat/src/steps/46-chart/HistoryPanel.tsx
apps/guide-stoat/src/steps/46-chart/Inspector.css
apps/guide-stoat/src/steps/46-chart/Inspector.tsx
apps/guide-stoat/src/steps/46-chart/Panels.tsx
apps/guide-stoat/src/steps/46-chart/SelectionList.tsx
apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx
apps/guide-stoat/src/steps/46-chart/Stoat.css
apps/guide-stoat/src/steps/46-chart/Stoat.tsx
apps/guide-stoat/src/steps/46-chart/StylePanel.tsx
apps/guide-stoat/src/steps/46-chart/TreePanel.tsx
apps/guide-stoat/src/steps/46-chart/arrange.ts
apps/guide-stoat/src/steps/46-chart/centers.ts
apps/guide-stoat/src/steps/46-chart/chart.ts
apps/guide-stoat/src/steps/46-chart/clipboard.ts
apps/guide-stoat/src/steps/46-chart/commands.ts

<!-- done: 8 findings, files read: 21 -->
