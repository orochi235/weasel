## Deleting an earlier added box makes Add Box overlap a surviving box
- where: apps/guide-stoat/src/steps/17-presets/edits.ts:30 (addBox)
- scenario: Add Box twice, delete Box 1, then Add Box again. The surviving count is one, so the new box gets Box 2's coordinates and label while the first slot stays empty.
- evidence: read
- severity: medium
- size: function
- cause: box count used as free slot index
- confidence: sure

## Drawing unrelated boxes can disable Add Box on an empty row
- where: apps/guide-stoat/src/steps/17-presets/edits.ts:24 (addedBoxesOf)
- scenario: Draw four boxes away from the Add Box row with the Box tool. All four have the box role and new IDs, so the toolbar reports that the row is full even with all four slots free.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx
- size: function
- cause: creation source and slot occupancy inferred from IDs
- confidence: sure

## Fourth-level descendants lose all indentation in the Boxes list
- where: apps/guide-stoat/src/steps/17-presets/Stoat.css:85 (.stoat-list)
- scenario: Open a Stoat save with four levels of groups, or build nested groups and list a box with four ancestors. SelectionList emits data-depth=4, which has no indentation rule, so the box lines up with root rows.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/17-presets/SelectionList.tsx
- size: line
- cause: fixed-depth selectors
- confidence: sure

## Move Group and Turn Group remain enabled for a locked group
- where: apps/guide-stoat/src/steps/17-presets/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order, then choose Arrange → Move group or Turn group. The command passes its existence check and calls setPose, which throws for a locked node. Both commands should be disabled while the group is locked.
- evidence: read
- severity: medium
- size: line
- cause: availability checks existence alone
- confidence: sure

## The Start color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:200 (StoatEditor)
- scenario: Lock Start or its layer in Paint order and drag Start's color slider. The slider still calls setBoxColor, and scene.update throws on the locked node. The slider should refuse the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/edits.ts
- size: line
- cause: missing effective lock check
- confidence: sure

## The Start color slider reports blue when Start has a gradient
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:199 (StoatEditor)
- scenario: Choose Recolor on the opening scene. Done's gradient moves to Start, colorIndexOf returns -1, and the slider shows and announces #9ecae1 as the current color instead of representing a fill outside the palette.
- evidence: read
- severity: low
- size: function
- cause: unknown fill index mapped to the first swatch
- confidence: sure

## Add Box stays enabled when its destination layer is locked
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:142 (StoatEditor)
- scenario: Lock the boxes layer with the row empty, then click Add Box or press B. The count still admits the command, but addBox attempts insertion onto the locked layer and the scene refuses it. The command should be disabled with the lock reason.
- evidence: read
- severity: medium
- size: line
- cause: availability checks capacity alone
- confidence: sure

## The overview allows resizes forbidden on the main canvas
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:262 (StoatEditor)
- scenario: Select Start and drag a resize handle inward on the overview. The main canvas applies the 60-by-40 minimum via DRAG_OPTIONS, but the overview edits the same scene with the default resize configuration.
- evidence: read
- severity: medium
- size: line
- cause: shared editing surface omits resize behavior
- confidence: likely

## Failed history restoration reports that Open failed after replacing the scene
- where: apps/guide-stoat/src/steps/17-presets/file.ts:24 (openFromFile)
- scenario: Open a document with a valid scene and paired history containing an operation unavailable in this step. loadState replaces the current scene, then strict restorePairedHistory throws and the status says the file could not be opened. The status should reflect that the scene was replaced, or a failed open should preserve the original scene.
- evidence: read
- severity: medium
- size: function
- cause: history restoration can fail after the scene has been installed
- confidence: sure

## Files read

apps/guide-stoat/src/steps/17-presets/ActionButton.tsx
apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx
apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx
apps/guide-stoat/src/steps/17-presets/HistoryPanel.tsx
apps/guide-stoat/src/steps/17-presets/PageCaption.tsx
apps/guide-stoat/src/steps/17-presets/SelectionList.tsx
apps/guide-stoat/src/steps/17-presets/Stoat.css
apps/guide-stoat/src/steps/17-presets/Stoat.tsx
apps/guide-stoat/src/steps/17-presets/TreePanel.tsx
apps/guide-stoat/src/steps/17-presets/arrange.ts
apps/guide-stoat/src/steps/17-presets/commands.ts
apps/guide-stoat/src/steps/17-presets/drawBox.ts
apps/guide-stoat/src/steps/17-presets/edits.ts
apps/guide-stoat/src/steps/17-presets/file.ts
apps/guide-stoat/src/steps/17-presets/menus.ts
apps/guide-stoat/src/steps/17-presets/paint.ts
apps/guide-stoat/src/steps/17-presets/preset.ts
apps/guide-stoat/src/steps/17-presets/tools.ts

<!-- done: 9 findings, files read: 18 -->
