## Deleting a middle added box makes the next addition overlap an occupied slot
- where: apps/guide-stoat/src/steps/14-drags/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, and add another box. The remaining count is one, so the new Box 2 covers the old Box 2 at (180, 180) while the first slot stays vacant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: node count used as slot index
- confidence: sure

## Locking the boxes layer leaves Add box enabled
- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:154 (StoatEditor)
- scenario: Lock the boxes layer with free slots remaining, then press Add box. The count check passes but scene.add throws because the destination layer is locked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enabled check omits the destination layer lock
- confidence: sure

## Move group and Turn group remain enabled for a locked group
- where: apps/guide-stoat/src/steps/14-drags/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order and run either Arrange command. The group still exists, so the enabled check passes and the pose write throws.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shared predicate tests existence alone
- confidence: sure

## A locked box makes Recolor silently fail
- where: apps/guide-stoat/src/steps/14-drags/edits.ts:52 (recolor)
- scenario: Lock Work and choose Recolor. The protected data write makes the scene reject and roll back the batch, but the menu offers the command and its handler discards the failed result.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/commands.ts
- size: function
- cause: eligibility ignores locked targets and the batch result is discarded
- confidence: sure

## Start's slider remains interactive when Start cannot be edited
- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:207 (StoatEditor)
- scenario: Lock Start and press an arrow key on the slider. The input callback attempts a scene.update and the lock guard throws. Deleting Start also leaves an interactive control whose edits silently do nothing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: slider availability ignores target state
- confidence: sure

## Canceling a slider drag replaces Start's gradient with a solid
- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:211 (StoatEditor)
- scenario: Recolor once so Start inherits Done's gradient, drag its color slider, then press Escape. Slider re-emits the starting numeric value zero, and Stoat writes the first solid color into history instead of restoring the gradient and discarding the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/edits.ts
- size: function
- cause: preview writes committed state and the starting index loses the original fill
- confidence: sure

## The color slider reports blue when Start displays a gradient
- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:210 (StoatEditor)
- scenario: Recolor once from the initial scene. Start displays Done's orange gradient while the thumb reports the first palette color, blue. Painting Start a custom solid outside the palette creates the same discrepancy.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing palette index is presented as a real stop
- confidence: sure

## A single solo toggle requires multiple Undo presses
- where: apps/guide-stoat/src/steps/14-drags/TreePanel.tsx:42 (TreePanel)
- scenario: Alt-click Work's visibility checkbox in the initial tree. LayerList sends several changed flags for one solo gesture. The independent scene writes create separate undo entries, so the first Undo leaves the tree partially soloed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multi-row update is applied outside a scene batch
- confidence: sure

## The Boxes list loses indentation at the fourth nesting level
- where: apps/guide-stoat/src/steps/14-drags/Stoat.css:85 (.stoat-list)
- scenario: Repeatedly group a selected group with another box. A box with four ancestors carries data-depth=4 and gets root indentation because selectors cover depths one through three.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/14-drags/SelectionList.tsx
- size: line
- cause: fixed list of supported depths
- confidence: sure

## Opening a document leaves the previous document's last history step on screen
- where: apps/guide-stoat/src/steps/14-drags/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Save the initial document, add a box, then open the saved file. The list resets to the loaded history, but Last step continues to say Add box. Open reuses the same scene object, and clearing or restoring history does not emit the observed step event.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/14-drags/Stoat.tsx, apps/guide-stoat/src/steps/14-drags/file.ts
- size: function
- cause: readout lifetime follows the scene instance across document replacement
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

<!-- done: 10 findings, files read: 16 -->
