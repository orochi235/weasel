## Canceling a stencil drag can still insert a stencil
- where: apps/guide-stoat/src/steps/36-large/StencilPalette.tsx:101 (StencilPalette)
- scenario: Start dragging a stencil with the mouse, press Escape while holding the button, and release over the original palette cell. The cancel path clears the ghost but leaves the cell's click handler armed, so the release can insert the stencil in the main canvas despite cancellation.
- evidence: read
- severity: medium
- size: function
- cause: click suppression only on normal drag end
- confidence: likely

## Add box remains enabled when the lane is locked
- where: apps/guide-stoat/src/steps/36-large/edits.ts:32 (canAddBox)
- scenario: Lock the opening lane in Paint order while it still has an empty slot, then press B. The enabled check counts the slot and allows the command, but the scene refuses insertion under the locked lane.
- evidence: read
- severity: medium
- size: line
- cause: capacity check omits effective parent lock
- confidence: sure

## Recolor attempts to update locked boxes
- where: apps/guide-stoat/src/steps/36-large/edits.ts:60 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor. The command still builds a setData op for Work, and the scene's update guard rejects it. The command should either exclude locked boxes from the rotation or refuse before starting.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/edits.ts, apps/guide-stoat/src/steps/36-large/commands.ts
- size: function
- cause: recolor uses unfiltered render order
- confidence: sure

## Start's color slider attempts to edit a locked Start box
- where: apps/guide-stoat/src/steps/36-large/toolbars.tsx:99 (HistoryBar)
- scenario: Lock Start in Paint order, then move the color slider. It still sends setBoxColor, which calls scene.update and throws on the locked node.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/toolbars.tsx, apps/guide-stoat/src/steps/36-large/edits.ts
- size: function
- cause: direct edit bypasses the toolbar's action availability checks
- confidence: sure

## Start's color slider stays active after the box disappears
- where: apps/guide-stoat/src/steps/36-large/toolbars.tsx:90 (HistoryBar)
- scenario: Open the large document or delete Start. The slider reports the first blue swatch and accepts input, but setBoxColor returns without an edit because Start does not exist. The control should show that it has no target.
- evidence: read
- severity: low
- size: function
- cause: missing target is represented as the first color
- confidence: sure

## The app can widen past its guide frame when the sidebar is resized
- where: apps/guide-stoat/src/steps/36-large/Stoat.css:65 (stoat-body)
- scenario: In Chapter 36's 832px frame, drag the sidebar toward its allowed 480px width. The fixed 560px stage and nonshrinking sidebar already require 1040px before the seam and padding, so the sidebar extends past the frame instead of remaining reachable in the layout.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.css, apps/guide-stoat/src/steps/36-large/prefs.ts
- size: design
- cause: sidebar width range ignores available workspace
- confidence: sure

## An earlier Open can replace a document chosen later
- where: apps/guide-stoat/src/steps/36-large/commands.ts:42 (useCommands)
- scenario: Choose a large saved JSON file, then invoke New while its file read is pending. The old Open still calls loadState when the read completes and replaces the new document. Two file reads can likewise finish in reverse order.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts, apps/guide-stoat/src/steps/36-large/file.ts
- size: design
- cause: asynchronous load has no document replacement guard
- confidence: sure

## Modified clicks on a connection handle are claimed with no matching action
- where: apps/guide-stoat/src/steps/36-large/connect.ts:120 (connectContribution)
- scenario: Hold Shift or Ctrl before pressing the connection handle, then release without dragging. The handle claims the pointer and the drag binding accepts the modifier, but the click sink matches only an unmodified click. This drops the claimed click and emits the development warning that the sink is meant to prevent.
- evidence: read
- severity: low
- size: line
- cause: click sink omits permitted modifiers
- confidence: sure

## Last step describes the previous document after New
- where: apps/guide-stoat/src/steps/36-large/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Undo an edit to get a Last step message, then choose New. The history list shows the new stack, but the message remains from the old stack because Stoat reloads in the same Scene and the observer state has no document reset.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/HistoryPanel.tsx, apps/guide-stoat/src/steps/36-large/Panels.tsx, apps/guide-stoat/src/steps/36-large/Stoat.tsx
- size: function
- cause: last-step state shares the lifetime of the scene object
- confidence: likely

## A zero-width outline becomes a solid box when zoomed out
- where: apps/guide-stoat/src/steps/36-large/drawBox.ts:114 (BOX_PAINTER block rung)
- scenario: Set a box's fill to None and its stroke width to zero using the inspector. At full detail it has no body ink. Zoom out until the block rung takes over with its parent still expanded. The stored stroke paint becomes an opaque rectangle even though the stroke has zero width.
- evidence: read
- severity: low
- size: function
- cause: low-detail paint ignores effective stroke width
- confidence: sure

## Open accepts a scene whose box data the painter cannot read
- where: apps/guide-stoat/src/steps/36-large/file.ts:35 (openFromFile)
- scenario: Open a scene document whose nodes pass the kit's snapshot shape check but whose box data has no stroke record, for example a saved JSON file edited to remove the outline. Open replaces the active scene and reports success. The next bounds or paint pass dereferences the missing stroke. The input should be rejected or normalized before it replaces the current scene.
- evidence: read
- severity: medium
- size: function
- cause: generic scene decoding leaves application data unchecked
- confidence: sure

## Files read

apps/guide-stoat/src/steps/36-large/ActionButton.tsx
apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
apps/guide-stoat/src/steps/36-large/CommandDialogs.tsx
apps/guide-stoat/src/steps/36-large/DispatchLog.tsx
apps/guide-stoat/src/steps/36-large/FrameReadout.tsx
apps/guide-stoat/src/steps/36-large/GridField.tsx
apps/guide-stoat/src/steps/36-large/HistoryPanel.tsx
apps/guide-stoat/src/steps/36-large/Inspector.css
apps/guide-stoat/src/steps/36-large/Inspector.tsx
apps/guide-stoat/src/steps/36-large/Panels.tsx
apps/guide-stoat/src/steps/36-large/SelectionList.tsx
apps/guide-stoat/src/steps/36-large/StencilPalette.tsx
apps/guide-stoat/src/steps/36-large/Stoat.css
apps/guide-stoat/src/steps/36-large/Stoat.tsx
apps/guide-stoat/src/steps/36-large/StylePanel.tsx
apps/guide-stoat/src/steps/36-large/TreePanel.tsx
apps/guide-stoat/src/steps/36-large/arrange.ts
apps/guide-stoat/src/steps/36-large/centers.ts
apps/guide-stoat/src/steps/36-large/clipboard.ts
apps/guide-stoat/src/steps/36-large/commands.ts
apps/guide-stoat/src/steps/36-large/connect.ts
apps/guide-stoat/src/steps/36-large/cursors.ts
apps/guide-stoat/src/steps/36-large/document.ts
apps/guide-stoat/src/steps/36-large/drawBox.ts
apps/guide-stoat/src/steps/36-large/edits.ts
apps/guide-stoat/src/steps/36-large/file.ts
apps/guide-stoat/src/steps/36-large/fonts.ts
apps/guide-stoat/src/steps/36-large/handle.ts
apps/guide-stoat/src/steps/36-large/icons.ts
apps/guide-stoat/src/steps/36-large/label.ts
apps/guide-stoat/src/steps/36-large/lane.ts
apps/guide-stoat/src/steps/36-large/large.ts
apps/guide-stoat/src/steps/36-large/link.ts
apps/guide-stoat/src/steps/36-large/menus.ts
apps/guide-stoat/src/steps/36-large/paint.ts
apps/guide-stoat/src/steps/36-large/prefs.ts
apps/guide-stoat/src/steps/36-large/preset.ts
apps/guide-stoat/src/steps/36-large/properties.ts
apps/guide-stoat/src/steps/36-large/rulers.ts
apps/guide-stoat/src/steps/36-large/shell.ts
apps/guide-stoat/src/steps/36-large/stencilDrop.ts
apps/guide-stoat/src/steps/36-large/stencilHandler.ts
apps/guide-stoat/src/steps/36-large/stencils.ts
apps/guide-stoat/src/steps/36-large/theme.ts
apps/guide-stoat/src/steps/36-large/toolbars.tsx
apps/guide-stoat/src/steps/36-large/tools.ts

<!-- done: 11 findings, files read: 46 -->
