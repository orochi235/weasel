## Deleting an early added box makes the next box overlap a surviving box
- where: apps/guide-stoat/src/steps/14-drags/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then Add box again → the surviving count is one, so the new box uses Box 2's position and label instead of filling the vacant first slot.
- evidence: read
- severity: medium
- size: function
- cause: occupancy inferred from box count
- confidence: sure

## The color slider reports blue when Start has a gradient or custom color
- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:210 (StoatEditor)
- scenario: Click Recolor on the initial scene → Start receives Done's gradient, but the slider and its accessible value still report the first palette blue. Selecting and painting Start with the initial pale-yellow paint color has the same mismatch.
- evidence: read
- severity: low
- size: function
- cause: out-of-palette sentinel mapped to a real color
- confidence: sure

## The Boxes list loses indentation at the fourth nesting level
- where: apps/guide-stoat/src/steps/14-drags/Stoat.css:85 (depth selectors)
- scenario: Add boxes and repeatedly group the current group with another box → rows with four ancestors return to the top-level indentation instead of appearing deeper than rows with three ancestors.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/14-drags/Stoat.css, apps/guide-stoat/src/steps/14-drags/SelectionList.tsx
- size: line
- cause: hard-coded depth selectors
- confidence: sure

## Move group and Turn group remain enabled after the group is locked
- where: apps/guide-stoat/src/steps/14-drags/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order, then choose Arrange → Turn group or Move group → the existence check still enables the command and its scene.setPose throws on the locked group instead of the command refusing.
- evidence: read
- severity: medium
- size: line
- cause: enablement ignores scene lock
- confidence: sure

## Start's color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:211 (StoatEditor)
- scenario: Lock Start or its Boxes layer in Paint order, then press Right on the color slider → the enabled control attempts scene.update on a locked node and throws. Deleting Start also leaves the slider enabled even though its edits are discarded.
- evidence: read
- severity: medium
- size: line
- cause: editable control ignores target availability and lock
- confidence: sure

## Canceling a color drag leaves the preview color and its history entry applied
- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:211 (StoatEditor)
- scenario: Drag Start's color slider to another color and press Escape → Slider cancels the edit without onChange, but onInput has already written the color to the document and history. The canceled edit remains applied and unsealed, allowing the next color drag to fold into it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/Stoat.tsx, apps/guide-stoat/src/steps/14-drags/edits.ts
- size: function
- cause: preview writes recorded with no cancel path
- confidence: sure

## Failed history restore can replace the open document despite the failure message
- where: apps/guide-stoat/src/steps/14-drags/file.ts:24 (openFromFile)
- scenario: Open a document with a valid scene and matching paired history containing an operation this step cannot rebuild → loadState replaces the current scene and clears its history before strict restore throws. The status says the file could not open even though the live document has changed.
- evidence: read
- severity: medium
- size: function
- cause: live scene replaced before fallible history restore
- confidence: sure

## Files read

apps/guide-stoat/src/steps/14-drags/ActionButton.tsx
apps/guide-stoat/src/steps/14-drags/DispatchLog.tsx
apps/guide-stoat/src/steps/14-drags/HistoryPanel.tsx
apps/guide-stoat/src/steps/14-drags/PageCaption.tsx
apps/guide-stoat/src/steps/14-drags/SelectionList.tsx
apps/guide-stoat/src/steps/14-drags/Stoat.css
apps/guide-stoat/src/steps/14-drags/Stoat.tsx
apps/guide-stoat/src/steps/14-drags/TreePanel.tsx
apps/guide-stoat/src/steps/14-drags/bindings.ts
apps/guide-stoat/src/steps/14-drags/commands.ts
apps/guide-stoat/src/steps/14-drags/drawBox.ts
apps/guide-stoat/src/steps/14-drags/edits.ts
apps/guide-stoat/src/steps/14-drags/file.ts
apps/guide-stoat/src/steps/14-drags/menus.ts
apps/guide-stoat/src/steps/14-drags/move.ts
apps/guide-stoat/src/steps/14-drags/paint.ts
<!-- done: 7 findings, files read: 16 -->
