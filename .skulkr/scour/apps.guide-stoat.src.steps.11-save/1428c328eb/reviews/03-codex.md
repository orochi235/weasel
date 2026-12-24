## Adding after deleting an earlier box reuses an occupied slot
- where: apps/guide-stoat/src/steps/11-save/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then Add box again. The remaining count is one, so the new Box 2 and its label are put directly over the existing Box 2, leaving the first slot open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: count used as free-slot index
- confidence: sure

## Start's color slider shows blue for fills it cannot represent
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:193 (StoatEditor)
- scenario: Recolor the opening scene so Start receives Done's gradient, or select Start and Paint with a custom color outside the palette. The thumb and accessible value report the first blue swatch even though Start has a different fill. The control should indicate a custom or mixed-outside-palette value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: out-of-palette sentinel clamped to a valid swatch
- confidence: sure

## Start's color slider stays active after Start is deleted
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:194 (StoatEditor)
- scenario: Delete Start and operate its color slider. The slider still presents an editable color, but setBoxColor returns without changing anything, so the control should disable while its target is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no target-availability check in the control
- confidence: sure

## Deeply nested groups lose their indentation
- where: apps/guide-stoat/src/steps/11-save/Stoat.css:85 (selection list depth rules)
- scenario: Repeatedly group a box or group with another box, adding more boxes as needed. At four ancestors the child row returns to the default indentation and appears outside the hierarchy. The selectors only handle depths one through three.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/11-save/SelectionList.tsx
- size: function
- cause: fixed depth selectors for an unbounded tree
- confidence: sure

## Duplicating the opening boxes can fill an empty Add box row
- where: apps/guide-stoat/src/steps/11-save/edits.ts:24 (addedBoxesOf)
- scenario: Duplicate Start repeatedly before using Add box. The duplicates have new IDs and still have box data, so they count against all four Add box slots even though none was inserted in the row. Add box then reports that the row is full.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/Stoat.tsx
- size: design
- cause: exclusion by opening IDs substitutes for row occupancy
- confidence: sure

## Move group and Turn group remain enabled for a locked group
- where: apps/guide-stoat/src/steps/11-save/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order and choose either command from Arrange. The enabled predicate only checks existence, so the command reaches setPose and throws under the scene lock guard. The menu should disable both commands while the group is effectively locked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: existence-only action guard
- confidence: sure

## The color slider attempts to update locked boxes
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:194 (StoatEditor)
- scenario: Lock Start or its layer in Paint order and move the slider. Its input handler calls scene.update through setBoxColor and the lock guard throws. The slider should disable while Start is effectively locked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing effective lock check
- confidence: sure

## Add box remains enabled when the boxes layer is locked
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:138 (StoatEditor)
- scenario: Lock the boxes layer with free slots remaining and click Add box. The capacity guard passes and scene.add refuses the write to the locked layer. The action should surface the lock before invocation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: capacity-only action guard
- confidence: sure

## Recolor submits writes to locked boxes
- where: apps/guide-stoat/src/steps/11-save/edits.ts:47 (recolor)
- scenario: Lock Work in Paint order and use Edit → Recolor on the opening scene. Work remains in the cycle and receives a setData op, which reaches scene.update and throws. Recolor should disable when it cannot complete the cycle or operate on the eligible subset.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts
- size: function
- cause: recolor plans writes without checking locks
- confidence: sure

## Open reports failure after replacing the current scene
- where: apps/guide-stoat/src/steps/11-save/file.ts:24 (openFromFile)
- scenario: Open a saved file with an intact scene and a paired history whose entries were corrupted, for example a current-form history with an invalid undo stack. The scene is replaced and its old undo stack cleared before strict history restore throws. The status says the file could not open even though its content replaced the current document. Keep the old document on failure or report that the new scene opened without its history.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snapshot installation precedes fallible history restore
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

<!-- done: 10 findings, files read: 13 -->
