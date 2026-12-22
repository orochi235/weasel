## Adding a box after deleting an earlier box overlaps a surviving box
- where: apps/guide-stoat/src/steps/11-save/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The surviving count is one, so the new box reuses Box 2's coordinates and label instead of taking the vacant first slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: count used as free slot index
- confidence: sure

## Add box stays enabled on a locked boxes layer
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:138 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while the row has room. Add box stays enabled in the toolbar and menu, but invoking it calls scene.add on the locked layer and the scene refuses the write with an error.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: admission checks capacity alone
- confidence: sure

## Start's color slider accepts edits to a locked box
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:194 (StoatEditor)
- scenario: Lock Start in Paint order, then move its color slider. The slider calls setBoxColor, whose scene.update throws for a locked node. The control should disable editing while the effective lock is set.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/edits.ts
- size: function
- cause: missing target lock check
- confidence: sure

## Start's color slider advertises blue for unmapped fills and for a deleted Start
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:193 (StoatEditor)
- scenario: Invoke Recolor once in the opening document and Start gets Done's orange gradient. The slider announces the first blue swatch as its current value. Deleting Start also advertises blue and leaves an interactive slider whose writes silently do nothing. The control should disclose a custom fill or unavailable target as appropriate.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing and unmapped colors collapse to preset zero
- confidence: sure

## Move group and Turn group allow writes to a locked group
- where: apps/guide-stoat/src/steps/11-save/commands.ts:35 (commandsOf)
- scenario: Lock the opening group, or lock the entire boxes layer, then invoke Move group or Turn group from Arrange. The group still exists, so the action remains enabled and scene.setPose throws. The commands should refuse while the group is effectively locked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: action admission only checks existence
- confidence: sure

## Recolor tries to write locked boxes
- where: apps/guide-stoat/src/steps/11-save/edits.ts:49 (recolor)
- scenario: Lock Work in Paint order and invoke Recolor from Edit. Work is still in render order, so Recolor emits a setData for it and the scene adapter refuses the write. The command should account for locks before attempting the operation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts
- size: function
- cause: recolor uses render order without checking editability
- confidence: sure

## One Paint order solo gesture creates multiple undo entries
- where: apps/guide-stoat/src/steps/11-save/TreePanel.tsx:42 (TreePanel.write)
- scenario: Alt-click Start's visibility checkbox with the opening scene visible. LayerList supplies multiple flag changes to solo that row. The callback records separate scene edits, so Undo restores only the last changed flag and leaves the drawing partly soloed. A single undo should reverse the gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one user gesture applied as unbatched mutator calls
- confidence: sure

## Open reports failure after replacing the current drawing and clearing its undo
- where: apps/guide-stoat/src/steps/11-save/file.ts:24 (openFromFile)
- scenario: Open a Stoat save with a valid scene and matching history pair whose history contains an unsupported op, such as an otherwise compatible save from a chapter with additional ops. loadState replaces the drawing and clears its history, then strict restore throws and the status says the file could not be opened. The app should preserve the prior document on failure or report that the new drawing opened without history.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene replacement precedes fallible history restoration under one success status
- confidence: sure

## Deeply nested boxes lose indentation in the Boxes list
- where: apps/guide-stoat/src/steps/11-save/Stoat.css:85 (Boxes list depth styling)
- scenario: Repeatedly group existing groups with other boxes until a box has four ancestors. SelectionList emits depth 4 and the CSS falls back to ordinary root padding, visually placing that box above its ancestors in the hierarchy. Indentation should continue to encode depth.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/11-save/SelectionList.tsx
- size: line
- cause: depth styling stops at three
- confidence: sure

## Files read

apps/guide-stoat/src/steps/11-save/ActionButton.tsx
apps/guide-stoat/src/steps/11-save/HistoryPanel.tsx
apps/guide-stoat/src/steps/11-save/PageCaption.tsx
apps/guide-stoat/src/steps/11-save/SelectionList.tsx
apps/guide-stoat/src/steps/11-save/Stoat.css
apps/guide-stoat/src/steps/11-save/Stoat.tsx
apps/guide-stoat/src/steps/11-save/TreePanel.tsx
apps/guide-stoat/src/steps/11-save/commands.ts
apps/guide-stoat/src/steps/11-save/drawBox.ts
apps/guide-stoat/src/steps/11-save/edits.ts
apps/guide-stoat/src/steps/11-save/file.ts
apps/guide-stoat/src/steps/11-save/menus.ts
apps/guide-stoat/src/steps/11-save/paint.ts

<!-- done: 9 findings, files read: 13 -->
