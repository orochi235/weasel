## The Start color slider shows blue for fills outside its palette
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:90 (HistoryBar)
- scenario: Recolor gives Start Later's fill, then another Recolor gives it Done's gradient. For the gradient the slider reports the first palette color even though Start has a gradient. Deleting Start likewise leaves an enabled slider that silently ignores edits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing and unmatched colors are mapped to the first palette entry
- confidence: sure

## The overview allows resizes below Stoat's minimum size
- where: apps/guide-stoat/src/steps/35-forge/Stoat.tsx:285 (StoatEditor)
- scenario: Resize a box in the main workspace and its drag clamps to 60 by 40. Resize the same box through the interactive overview and its select tool does not receive that clamp.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize behavior passed to only one canvas
- confidence: sure

## Add box is enabled for a locked lane
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:32 (canAddBox)
- scenario: Lock the opening lane in Paint order while it has space. B and the Add box button still pass their enabled check, then scene.add refuses insertion under the locked lane. The action should refuse before attempting the edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capacity check omits effective lock
- confidence: sure

## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:59 (recolor)
- scenario: Lock Work in Paint order, then invoke Recolor. The batch includes a data update for Work and the scene refuses that write, so the rotation across the remaining editable boxes cannot complete. The command should account for the lock before submitting writes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/commands.ts
- size: function
- cause: recolor gathers every box without checking locks
- confidence: sure

## Start's color slider tries to edit a locked Start
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:95 (HistoryBar)
- scenario: Lock Start using Paint order, then move its color slider. The control is still enabled and its direct scene.update attempts a forbidden write.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/edits.ts
- size: function
- cause: slider and setter do not check the target lock
- confidence: sure

## Canceling the color slider leaves its document edit in history
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:99 (HistoryBar)
- scenario: Drag Start's color thumb to a different swatch and press Escape. Slider reports cancellation, but Stoat already wrote the preview through setBoxColor and supplies only a commit callback. The change survives cancellation and the coalescing key remains open, so a later drag can join the canceled drag's entry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/edits.ts
- size: design
- cause: slider previews are tracked writes without a cancellation path
- confidence: sure

## Links reverse direction between partially overlapping boxes
- where: apps/guide-stoat/src/steps/35-forge/link.ts:29 (endsOf)
- scenario: Put two 120-wide boxes at the same Y with their centers 90 units apart. Neither center lies in the other box, yet their edge intersections are 60 and 30 units from the source center. The link runs backward with its arrowhead pointing toward the source. A link should have no visible segment when the edges leave no gap along the line of centers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge intersections are checked independently without checking their order
- confidence: sure

## A pending Open can replace a document created by a later New
- where: apps/guide-stoat/src/steps/35-forge/commands.ts:41 (useCommands)
- scenario: Choose a large saved Stoat file, then run New while the file is being read. New installs a fresh document, but the older Open continues and replaces it with the file's scene and history. An older read should no longer be allowed to replace the current document once a later replacement command has run.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/file.ts
- size: function
- cause: asynchronous load commits without checking for a newer document command
- confidence: sure

## The 100% command jumps away from the current page
- where: apps/guide-stoat/src/steps/35-forge/commands.ts:56 (useCommands)
- scenario: Go to page two with the page strip and choose 100%. HOME_VIEW sets translation to zero as well as setting scale to one, jumping back to page one. Changing the zoom to actual size should keep the current workspace location in view.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: home view replaces both zoom and pan
- confidence: sure

## The box tool previews insertion into an entered group but commits to the page
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw a box. The stock insert session resolves its preview parent through insertInto, but the custom commit resolves a fresh site using only the press point. The box and its label land beside the group, so moving the group leaves the drawn box behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert does not read the active insertion container
- confidence: sure

## Canceling a stencil carry can still activate the stencil row
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:101 (StencilPalette)
- scenario: Drag a stencil horizontally within its own row past the threshold, press Escape, and release on the row. Cancel closes the carry and releases capture, but only the normal end callback suppresses a click. With press and release on the same row the resulting click can insert a stencil even though the carry was canceled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression only runs on normal carry end
- confidence: likely

## Files read

apps/guide-stoat/src/steps/35-forge/ActionButton.tsx
apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
apps/guide-stoat/src/steps/35-forge/CommandDialogs.tsx
apps/guide-stoat/src/steps/35-forge/DispatchLog.tsx
apps/guide-stoat/src/steps/35-forge/GridField.tsx
apps/guide-stoat/src/steps/35-forge/HistoryPanel.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.tsx
apps/guide-stoat/src/steps/35-forge/Panels.tsx
apps/guide-stoat/src/steps/35-forge/SelectionList.tsx
apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx
apps/guide-stoat/src/steps/35-forge/Stoat.css
apps/guide-stoat/src/steps/35-forge/Stoat.tsx
apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
apps/guide-stoat/src/steps/35-forge/TreePanel.tsx
apps/guide-stoat/src/steps/35-forge/arrange.ts
apps/guide-stoat/src/steps/35-forge/centers.ts
apps/guide-stoat/src/steps/35-forge/clipboard.ts
apps/guide-stoat/src/steps/35-forge/commands.ts
apps/guide-stoat/src/steps/35-forge/connect.ts
apps/guide-stoat/src/steps/35-forge/cursors.ts
apps/guide-stoat/src/steps/35-forge/document.ts
apps/guide-stoat/src/steps/35-forge/drawBox.ts
apps/guide-stoat/src/steps/35-forge/edits.ts
apps/guide-stoat/src/steps/35-forge/file.ts
apps/guide-stoat/src/steps/35-forge/fonts.ts
apps/guide-stoat/src/steps/35-forge/handle.ts
apps/guide-stoat/src/steps/35-forge/icons.ts
apps/guide-stoat/src/steps/35-forge/label.ts
apps/guide-stoat/src/steps/35-forge/lane.ts
apps/guide-stoat/src/steps/35-forge/link.ts
apps/guide-stoat/src/steps/35-forge/menus.ts
apps/guide-stoat/src/steps/35-forge/paint.ts
apps/guide-stoat/src/steps/35-forge/prefs.ts
apps/guide-stoat/src/steps/35-forge/preset.ts
apps/guide-stoat/src/steps/35-forge/properties.ts
apps/guide-stoat/src/steps/35-forge/rulers.ts
apps/guide-stoat/src/steps/35-forge/shell.ts
apps/guide-stoat/src/steps/35-forge/stencilDrop.ts
apps/guide-stoat/src/steps/35-forge/stencilHandler.ts
apps/guide-stoat/src/steps/35-forge/stencils.ts
apps/guide-stoat/src/steps/35-forge/theme.ts
apps/guide-stoat/src/steps/35-forge/toolbars.tsx
apps/guide-stoat/src/steps/35-forge/tools.ts

<!-- done: 11 findings, files read: 46 -->
