## Deeply nested groups lose their selection-list indentation
- where: apps/guide-stoat/src/steps/16-tools/Stoat.css:85 (selection list depth styles)
- scenario: Group a box with a peer and repeat with the resulting group and fresh peers until the box has four ancestors. SelectionList emits data-depth="4", for which the stylesheet supplies no indentation, so the box looks like a root row.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/16-tools/SelectionList.tsx
- size: function
- cause: hard-coded depth selectors
- confidence: sure

## Add box overlaps the last occupied slot after an earlier box is deleted
- where: apps/guide-stoat/src/steps/16-tools/edits.ts:30 (addBox)
- scenario: Add three boxes, delete Box 2, and add again. The remaining count is two, so the new box gets Box 3's coordinates and label while the second slot stays empty.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx
- size: design
- cause: occupied count used as a free slot index
- confidence: sure

## Draw and Duplicate consume the Add box row's capacity
- where: apps/guide-stoat/src/steps/16-tools/edits.ts:24 (addedBoxesOf)
- scenario: Draw four boxes with the Box tool away from the row, or duplicate the opening boxes four times. Add box reports "The row is full" while all four row slots are vacant. Drawing even one unrelated box skips the first slot on the next Add box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx
- size: design
- cause: non-opening IDs treated as row membership
- confidence: sure

## Start's color slider announces blue for fills outside its palette
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:220 (StoatEditor)
- scenario: Use Edit > Recolor on the opening scene. Start gets Done's gradient, but the slider shows and announces the first solid blue swatch because its index of -1 is clamped to zero. Deleting Start also leaves the same blue slider enabled, with edits silently ignored.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unknown and absent fill mapped to a valid swatch
- confidence: sure

## An Open that reports failure can already have replaced the document
- where: apps/guide-stoat/src/steps/16-tools/file.ts:25 (openFromFile)
- scenario: Open a saved scene whose paired history has an unsupported or malformed operation, as can occur with a file saved by a newer version. loadState replaces the current document before strict restorePairedHistory throws. The status says the file could not be opened even though the previous scene has already been displaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene replaced before history restoration succeeds
- confidence: sure

## Move group and Turn group stay enabled when the group is locked
- where: apps/guide-stoat/src/steps/16-tools/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order, then choose Arrange > Turn group or Move group. The command still passes its existence check and invokes setPose, whose lock guard rejects the edit by throwing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: command enablement ignores effective lock
- confidence: sure

## Start's color slider calls a throwing mutator when Start is locked
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:221 (StoatEditor)
- scenario: Lock Start or its layer in Paint order and move the color slider. The slider stays interactive and setBoxColor calls scene.update, which throws on the effective lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/edits.ts
- size: function
- cause: slider and color mutator ignore effective lock
- confidence: sure

## Undo only partly reverses a Paint order solo toggle
- where: apps/guide-stoat/src/steps/16-tools/TreePanel.tsx:43 (TreePanel)
- scenario: Alt-click Start's visibility control with the opening scene visible. LayerList returns several flag changes as one operation, but TreePanel writes each separately. One undo restores only the final flag, and reaching the original visibility takes multiple undos.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multi-row edit lacks a scene batch
- confidence: sure

## Files read

apps/guide-stoat/src/steps/16-tools/ActionButton.tsx
apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx
apps/guide-stoat/src/steps/16-tools/DispatchLog.tsx
apps/guide-stoat/src/steps/16-tools/HistoryPanel.tsx
apps/guide-stoat/src/steps/16-tools/PageCaption.tsx
apps/guide-stoat/src/steps/16-tools/SelectionList.tsx
apps/guide-stoat/src/steps/16-tools/Stoat.css
apps/guide-stoat/src/steps/16-tools/Stoat.tsx
apps/guide-stoat/src/steps/16-tools/TreePanel.tsx
apps/guide-stoat/src/steps/16-tools/arrange.ts
apps/guide-stoat/src/steps/16-tools/bindings.ts
apps/guide-stoat/src/steps/16-tools/commands.ts
apps/guide-stoat/src/steps/16-tools/drawBox.ts
apps/guide-stoat/src/steps/16-tools/edits.ts
apps/guide-stoat/src/steps/16-tools/file.ts
apps/guide-stoat/src/steps/16-tools/menus.ts
apps/guide-stoat/src/steps/16-tools/move.ts
apps/guide-stoat/src/steps/16-tools/paint.ts
apps/guide-stoat/src/steps/16-tools/tools.ts

<!-- done: 8 findings, files read: 19 -->
