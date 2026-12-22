## Deleting an added box can make the next box overlap an occupied slot
- where: apps/guide-stoat/src/steps/11-save/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The surviving count is one, so the new Box 2 lands over the existing Box 2 while the first slot stays empty.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/Stoat.tsx
- size: function
- cause: box count used as slot index
- confidence: sure

## The Start color slider reports blue for fills outside its palette
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:193 (StoatEditor)
- scenario: Invoke Recolor in the opening scene. Start inherits Done's gradient, but the slider announces and displays the first solid blue swatch as its current value.
- evidence: read
- severity: medium
- size: design
- cause: unmatched fill mapped to first swatch
- confidence: sure

## Start's color control remains enabled after Start is deleted
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:190 (StoatEditor)
- scenario: Delete Start and use its color slider. The slider still presents a color and accepts input, but setBoxColor returns without changing anything.
- evidence: read
- severity: low
- size: line
- cause: missing target availability check
- confidence: sure

## Duplicating opening boxes can disable Add box while the whole row is empty
- where: apps/guide-stoat/src/steps/11-save/edits.ts:24 (addedBoxesOf)
- scenario: Duplicate Start four times via the selection and toolbar without using Add box. The copies have fresh IDs, so all four count against the row capacity even though the copies are near Start and the dedicated row is empty.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/Stoat.tsx
- size: design
- cause: original IDs used to infer row occupancy
- confidence: sure

## Locking the boxes layer leaves Add box enabled
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:138 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while the row has space, then press Add box. The capacity check permits the action and scene.add refuses the locked destination by throwing.
- evidence: read
- severity: medium
- size: line
- cause: destination lock omitted from action enablement
- confidence: sure

## Moving or turning a locked group invokes a forbidden pose edit
- where: apps/guide-stoat/src/steps/11-save/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order and invoke Move group or Turn group. Both remain enabled because the group exists, and setPose throws because the group is locked.
- evidence: read
- severity: medium
- size: line
- cause: existence check omits effective lock
- confidence: sure

## The Start color slider attempts to recolor a locked box
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:194 (StoatEditor)
- scenario: Lock Start in Paint order and move its color slider. The input calls setBoxColor, which calls scene.update, and the scene rejects the edit by throwing.
- evidence: read
- severity: medium
- size: line
- cause: slider remains interactive under a scene lock
- confidence: sure

## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/11-save/edits.ts:47 (recolor)
- scenario: Lock Work and invoke Recolor. Recolor includes Work in its write batch, so the default adapter attempts an update that the scene's lock guard refuses. The menu offers the command without any lock-based refusal.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts
- size: function
- cause: recolor operands ignore locks
- confidence: sure

## One Alt-click in Paint order creates multiple undo steps
- where: apps/guide-stoat/src/steps/11-save/TreePanel.tsx:43 (TreePanel)
- scenario: Alt-click Work's visibility checkbox in the opening scene. LayerList asks to hide several other rows, and each setter records its own undo entry. A single Undo leaves part of the visibility change applied.
- evidence: read
- severity: medium
- size: function
- cause: one toggle gesture writes outside a shared scene batch
- confidence: sure

## A history restore error reports a failed open after replacing the document
- where: apps/guide-stoat/src/steps/11-save/file.ts:24 (openFromFile)
- scenario: Open a saved scene whose matching history has a malformed entry or an op unavailable in this build. loadState replaces the current scene before strict restore throws. The status says “Could not open” even though the previous document and its undo stack have already been replaced.
- evidence: read
- severity: medium
- size: function
- cause: scene load commits before history restore and shares its error path
- confidence: sure

## History keeps showing the previous document's last step after Open
- where: apps/guide-stoat/src/steps/11-save/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Undo an edit, then open a saved document. Open loads in place with the same scene object, so the history list switches documents while Last step retains the earlier document's undo message until another step is observed.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/11-save/Stoat.tsx, apps/guide-stoat/src/steps/11-save/file.ts
- size: function
- cause: last-step state lives across in-place document replacement
- confidence: likely

## Boxes at depth four lose all indentation
- where: apps/guide-stoat/src/steps/11-save/Stoat.css:85 (.stoat-list)
- scenario: Group the opening group with Start, then group the result with an added box twice. Work now has four ancestors, and its row falls back to root padding while its parent is indented.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/11-save/SelectionList.tsx
- size: function
- cause: indentation stops at three ancestors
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

<!-- done: 12 findings, files read: 13 -->
