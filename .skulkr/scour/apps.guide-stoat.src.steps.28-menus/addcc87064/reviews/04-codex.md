## 100% jumps away from the current page
- where: apps/guide-stoat/src/steps/28-menus/commands.ts:76 (commandsOf)
- scenario: Choose Next page, then 100%. The command replaces the whole view with HOME_VIEW, moving the viewport back to the origin and losing the page the user was inspecting. An actual-size zoom should retain the current view's focal point.
- evidence: read
- severity: medium
- size: line
- cause: whole-view reset in zoom command
- confidence: sure

## Add box tries to insert into a locked lane
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:32 (canAddBox)
- scenario: Lock the lane in Paint order and press B. With an empty lane the command still passes its capacity check, then scene.add throws because the parent is locked. The command should refuse a locked destination before dispatch.
- evidence: read
- severity: medium
- size: function
- cause: capacity checked without effective lock
- confidence: sure

## Move group and Turn group accept an unrelated node with the opening group's ID
- where: apps/guide-stoat/src/steps/28-menus/commands.ts:44 (canPoseGroup)
- scenario: Open a valid document containing a mark with ID group. The two Arrange commands enable and mutate the mark, although the commands target a group and should refuse when that group is absent.
- evidence: read
- severity: low
- size: line
- cause: ID lookup without a kind check
- confidence: sure

## The Start color slider shows blue for any unlisted paint
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:235 (StoatEditor)
- scenario: Use the Style panel to give Start a gradient or any color outside the preset palette. The slider reports the first palette swatch as its actual value, including its accessible value text. The control should show that the current fill is outside the palette.
- evidence: read
- severity: low
- size: function
- cause: unknown color coerced to the first swatch
- confidence: sure

## Recolor fails for every box when one box is locked
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:59 (recolor)
- scenario: Lock Start in Paint order and choose Edit → Recolor. The command still offers and batches a setData for Start. The scene refuses the locked edit and rolls back the entire batch. Recolor should either operate on editable boxes or report that the rotation is unavailable.
- evidence: read
- severity: medium
- size: function
- cause: recolor collects locked nodes
- confidence: sure

## Start's color slider offers edits that throw after Start is locked
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:236 (StoatEditor)
- scenario: Lock Start in Paint order and drag its color slider. The input handler still calls setBoxColor and scene.update throws on the locked node. The slider should refuse while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/edits.ts
- size: function
- cause: slider has no lock gate
- confidence: sure

## Canceling a slider drag can replace Start's gradient with blue
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:235 (StoatEditor)
- scenario: Give Start a gradient in the Style panel, move its color slider and press Escape. The slider returns the original thumb position through onInput, but that position represents palette index zero. The handler writes blue instead of restoring the original gradient.
- evidence: read
- severity: medium
- size: function
- cause: thumb position used as the rollback value
- confidence: sure

## Drawing inside an entered group inserts a sibling of the group
- where: apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw a box. The insert gesture resolves its destination with the entered-group dep, but the custom commit only passes the world point to insertSite and puts the new box directly on the page. The committed box should be in the entered group and move with it.
- evidence: read
- severity: medium
- size: function
- cause: custom commit drops the container dep
- confidence: sure

## Snap to other boxes leaves connection-center snapping enabled
- where: apps/guide-stoat/src/steps/28-menus/connect.ts:67 (connectAction)
- scenario: Leave Snap on and turn off Snap to other boxes, then drag a connector within 24 screen pixels of a target center. The connect session explicitly registers BOX_CENTERS even though Stoat removed its ordinary box snap source. The connection endpoint still jumps onto another box.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/28-menus/Stoat.tsx
- size: function
- cause: independently supplied snap source ignores preference
- confidence: sure

## A second touch can erase the first stencil carry's ghost
- where: apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:47 (StencilPalette)
- scenario: Drag a stencil with one finger, tap another stencil with a second finger, and continue holding the first. The second pointer gets its own carry, and its release clears the single shared ghost even though the first carry remains active and can drop.
- evidence: read
- severity: low
- size: function
- cause: ghost has no owning pointer
- confidence: sure

## Files read

apps/guide-stoat/src/steps/28-menus/link.ts
apps/guide-stoat/src/steps/28-menus/TreePanel.tsx
apps/guide-stoat/src/steps/28-menus/Preferences.tsx
apps/guide-stoat/src/steps/28-menus/connect.ts
apps/guide-stoat/src/steps/28-menus/StoatMenuBar.tsx
apps/guide-stoat/src/steps/28-menus/properties.ts
apps/guide-stoat/src/steps/28-menus/handle.ts
apps/guide-stoat/src/steps/28-menus/CommandDialogs.tsx
apps/guide-stoat/src/steps/28-menus/PageCaption.tsx
apps/guide-stoat/src/steps/28-menus/rulers.ts
apps/guide-stoat/src/steps/28-menus/tools.ts
apps/guide-stoat/src/steps/28-menus/paint.ts
apps/guide-stoat/src/steps/28-menus/stencilDrop.ts
apps/guide-stoat/src/steps/28-menus/preset.ts
apps/guide-stoat/src/steps/28-menus/ActionButton.tsx
apps/guide-stoat/src/steps/28-menus/SelectionList.tsx
apps/guide-stoat/src/steps/28-menus/prefs.ts
apps/guide-stoat/src/steps/28-menus/edits.ts
apps/guide-stoat/src/steps/28-menus/GridField.tsx
apps/guide-stoat/src/steps/28-menus/pages.ts
apps/guide-stoat/src/steps/28-menus/file.ts
apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
apps/guide-stoat/src/steps/28-menus/arrange.ts
apps/guide-stoat/src/steps/28-menus/stencilHandler.ts
apps/guide-stoat/src/steps/28-menus/Stoat.tsx
apps/guide-stoat/src/steps/28-menus/document.ts
apps/guide-stoat/src/steps/28-menus/label.ts
apps/guide-stoat/src/steps/28-menus/menus.ts
apps/guide-stoat/src/steps/28-menus/HistoryPanel.tsx
apps/guide-stoat/src/steps/28-menus/StylePanel.tsx
apps/guide-stoat/src/steps/28-menus/clipboard.ts
apps/guide-stoat/src/steps/28-menus/stencils.ts
apps/guide-stoat/src/steps/28-menus/drawBox.ts
apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx
apps/guide-stoat/src/steps/28-menus/lane.ts
apps/guide-stoat/src/steps/28-menus/fonts.ts
apps/guide-stoat/src/steps/28-menus/commands.ts
apps/guide-stoat/src/steps/28-menus/Stoat.css
apps/guide-stoat/src/steps/28-menus/centers.ts
apps/guide-stoat/src/steps/28-menus/DispatchLog.tsx

<!-- done: 10 findings, files read: 40 -->
