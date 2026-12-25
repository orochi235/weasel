## Start’s color slider reports blue for fills outside its palette
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:235 (StoatEditor)
- scenario: Apply a custom fill to Start through Style or Paint. The slider displays its first blue swatch and announces that color even though the canvas shows the custom fill. It should indicate that the current fill is outside the slider’s palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: an unmatched color index is clamped to the first swatch
- confidence: sure

## The 100% zoom command resets the page position
- where: apps/guide-stoat/src/steps/28-menus/commands.ts:76 (commandsOf)
- scenario: Use Next page to show page two, then choose 100%. The view is replaced with the home transform and jumps back toward page one. Actual Size should change magnification while retaining the current page or focal point.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: absolute home transform used for a zoom command
- confidence: sure

## Connect draws a reversed arrow when two boxes partially overlap
- where: apps/guide-stoat/src/steps/28-menus/link.ts:30 (endsOf)
- scenario: Make a link between two 120-wide boxes and move them onto the same horizontal centerline with their centers 90 units apart. Each center remains outside the other box. The source edge is 60 units from the source center and the target edge is 30 units from it, so the arrow runs backward through the overlap. The connector should suppress this segment or handle the overlap without reversing direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge crossings are computed independently without checking their order
- confidence: sure

## Add box throws when the lane is locked
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:32 (canAddBox)
- scenario: Lock Lane using Paint order while it has a free slot, then click Add box or press B. The capacity check enables the action and scene.add rejects insertion under the locked parent. The action should refuse before entering the batch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the enabled predicate only checks lane capacity
- confidence: sure

## The Start color slider attempts to update a locked box
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:78 (setBoxColor)
- scenario: Lock Start through Paint order, then drag Start’s color slider. The slider still accepts input and calls scene.update, whose write lock guard throws. The slider should refuse the edit while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/Stoat.tsx
- size: function
- cause: the direct color edit checks the node role without checking its lock
- confidence: sure

## Canceling a color drag can replace Start’s custom fill with blue
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:236 (StoatEditor)
- scenario: Give Start a custom fill outside the six swatches, move its color slider, then cancel the drag. The slider rolls back by emitting the starting thumb value, zero, and the callback writes blue. A canceled edit should restore the custom fill.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/edits.ts
- size: function
- cause: drag rollback reconstructs paint from a lossy slider index
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:111 (StoatEditor)
- scenario: Uncheck Page 2’s visibility in Paint order. Its scene descendants disappear, but its white paper in both canvases and its caption in the main canvas still render. They should respect the page’s effective visibility.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page chrome is rendered from all placed pages without checking scene visibility
- confidence: sure

## Recolor attempts to write every box even when one is locked
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:58 (recolor)
- scenario: Lock Work with Paint order and choose Edit, Recolor. The menu still offers Recolor and the batch includes a setData for Work, which reaches the scene’s locked update guard. The command should exclude locked boxes from the rotation or refuse up front.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/commands.ts
- size: function
- cause: operands for the fill rotation ignore locks
- confidence: sure

## Files read
apps/guide-stoat/src/steps/28-menus/centers.ts
apps/guide-stoat/src/steps/28-menus/DispatchLog.tsx
apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
apps/guide-stoat/src/steps/28-menus/arrange.ts
apps/guide-stoat/src/steps/28-menus/stencilHandler.ts
apps/guide-stoat/src/steps/28-menus/Stoat.tsx
apps/guide-stoat/src/steps/28-menus/document.ts
apps/guide-stoat/src/steps/28-menus/label.ts
apps/guide-stoat/src/steps/28-menus/menus.ts
apps/guide-stoat/src/steps/28-menus/paint.ts
apps/guide-stoat/src/steps/28-menus/HistoryPanel.tsx
apps/guide-stoat/src/steps/28-menus/StylePanel.tsx
apps/guide-stoat/src/steps/28-menus/stencilDrop.ts
apps/guide-stoat/src/steps/28-menus/clipboard.ts
apps/guide-stoat/src/steps/28-menus/preset.ts
apps/guide-stoat/src/steps/28-menus/stencils.ts
apps/guide-stoat/src/steps/28-menus/prefs.ts
apps/guide-stoat/src/steps/28-menus/ActionButton.tsx
apps/guide-stoat/src/steps/28-menus/drawBox.ts
apps/guide-stoat/src/steps/28-menus/edits.ts
apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx
apps/guide-stoat/src/steps/28-menus/SelectionList.tsx
apps/guide-stoat/src/steps/28-menus/GridField.tsx
apps/guide-stoat/src/steps/28-menus/lane.ts
apps/guide-stoat/src/steps/28-menus/pages.ts
apps/guide-stoat/src/steps/28-menus/properties.ts
apps/guide-stoat/src/steps/28-menus/fonts.ts
apps/guide-stoat/src/steps/28-menus/file.ts
apps/guide-stoat/src/steps/28-menus/handle.ts
apps/guide-stoat/src/steps/28-menus/commands.ts
apps/guide-stoat/src/steps/28-menus/Stoat.css
apps/guide-stoat/src/steps/28-menus/link.ts
apps/guide-stoat/src/steps/28-menus/tools.ts
apps/guide-stoat/src/steps/28-menus/TreePanel.tsx
apps/guide-stoat/src/steps/28-menus/PageCaption.tsx
apps/guide-stoat/src/steps/28-menus/Preferences.tsx
apps/guide-stoat/src/steps/28-menus/connect.ts
apps/guide-stoat/src/steps/28-menus/StoatMenuBar.tsx
apps/guide-stoat/src/steps/28-menus/rulers.ts
apps/guide-stoat/src/steps/28-menus/CommandDialogs.tsx
<!-- done: 8 findings, files read: 40 -->
