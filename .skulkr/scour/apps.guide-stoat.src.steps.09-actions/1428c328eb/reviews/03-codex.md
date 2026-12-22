## Add box overlaps an existing box after an earlier box is deleted
- where: apps/guide-stoat/src/steps/09-actions/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The surviving count is one, so the new Box 2 is placed directly on the surviving Box 2 at x=180 while the first slot is empty.
- evidence: read
- severity: medium
- size: function
- cause: surviving box count used as a free slot index
- confidence: sure

## Duplicates can fill the Add box quota without using the added row
- where: apps/guide-stoat/src/steps/09-actions/edits.ts:24 (addedBoxesOf)
- scenario: Duplicate Start four times without using Add box. Duplicate gives each copy its own ID, so the next Add box is disabled with “The row is full” although the added row has no boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/Stoat.tsx
- size: design
- cause: non-opening IDs treated as added-row membership
- confidence: sure

## Start's color slider reports blue after Recolor applies a gradient
- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:162 (StoatEditor)
- scenario: Run Edit → Recolor on the opening scene. Start takes Done's gradient, but the slider clamps the unrepresented fill to the blue position and announces the blue hex code. With the thumb already at zero, selecting zero also cannot apply blue through an unchanged-value slider interaction.
- evidence: read
- severity: medium
- size: function
- cause: unrepresented fills mapped to a real palette stop
- confidence: likely

## Start's color remains interactive after Start is deleted
- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:159 (StoatEditor)
- scenario: Select Start and delete it. Its color slider still advertises blue and accepts input, but setBoxColor returns immediately because Start is absent.
- evidence: read
- severity: low
- size: line
- cause: slider has no target-availability gate
- confidence: sure

## Add box stays enabled when its destination layer is locked
- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:115 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while the added row has space. The toolbar and Edit menu still offer Add box. Its first scene.add throws at the layer lock guard, so the registry logs an error instead of displaying a disabled reason.
- evidence: read
- severity: medium
- size: line
- cause: action predicate checks capacity only
- confidence: sure

## Move group and Turn group stay enabled for a locked group
- where: apps/guide-stoat/src/steps/09-actions/commands.ts:30 (commandsOf)
- scenario: Lock the opening group or its layer in Paint order, then choose Move group or Turn group. Both remain enabled because the group exists, but scene.setPose throws and the action fails. The menu should show the lock as a refusal.
- evidence: read
- severity: medium
- size: line
- cause: shared action predicate checks existence only
- confidence: sure

## Recolor fails for every box when one box is locked
- where: apps/guide-stoat/src/steps/09-actions/edits.ts:47 (recolor)
- scenario: Lock Work in Paint order and run Edit → Recolor on the initial scene. The rotation includes Work, and committing its data hits the lock guard, so the batch cannot apply and the enabled command does nothing. The command needs to refuse this state or define a rotation over editable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/commands.ts
- size: function
- cause: recolor operands ignore effective locks
- confidence: sure

## Changing Start's color attempts a forbidden write while Start is locked
- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:163 (StoatEditor)
- scenario: Lock Start in Paint order, then move the slider to another color. The slider's input handler reaches scene.update, which throws for the locked node. The slider should refuse interaction while Start is locked.
- evidence: read
- severity: medium
- size: line
- cause: slider does not check the target's effective lock
- confidence: sure

## Clicking an unavailable box row clears an unrelated selection
- where: apps/guide-stoat/src/steps/09-actions/SelectionList.tsx:36 (SelectionList)
- scenario: Lock or hide Work in Paint order, select Start, then click Work in Boxes. Work's row still invokes normal replacement selection, and the scene filters Work out, leaving the selection empty. Activating the unavailable row should leave Start selected.
- evidence: read
- severity: low
- size: function
- cause: selectable rows dispatch before checking scene reachability
- confidence: sure

## Shift-arrow cannot extend the Boxes selection
- where: apps/guide-stoat/src/steps/09-actions/SelectionList.tsx:29 (SelectionList)
- scenario: Select Start in the Boxes list and press Shift+Down. ItemList moves focus to the opening group but does not extend the selection because Stoat supplies no onSelectRange callback. Shift-clicking the same two rows does extend selection.
- evidence: read
- severity: low
- size: line
- cause: keyboard range callback omitted
- confidence: sure

## Undo restores only part of a single Paint order solo click
- where: apps/guide-stoat/src/steps/09-actions/TreePanel.tsx:42 (TreePanel)
- scenario: Alt-click Start's visibility checkbox with the opening scene, then press Undo once. The toggle reports several visibility changes together, but each scene setter records separately, so one Undo leaves most of the solo effect in place.
- evidence: read
- severity: medium
- size: function
- cause: multi-row toggle changes written outside a scene batch
- confidence: sure

## Deeply nested Boxes rows snap back to root indentation
- where: apps/guide-stoat/src/steps/09-actions/Stoat.css:85
- scenario: Use Add box and repeatedly group the preceding group with another root box. Once a descendant has four ancestors, its data-depth is 4 and none of the indentation rules match, so it appears at root indentation beneath indented ancestors.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/09-actions/SelectionList.tsx
- size: line
- cause: depth styles stop at three
- confidence: sure

## Files read

apps/guide-stoat/src/steps/09-actions/ActionButton.tsx
apps/guide-stoat/src/steps/09-actions/HistoryPanel.tsx
apps/guide-stoat/src/steps/09-actions/PageCaption.tsx
apps/guide-stoat/src/steps/09-actions/SelectionList.tsx
apps/guide-stoat/src/steps/09-actions/Stoat.css
apps/guide-stoat/src/steps/09-actions/Stoat.tsx
apps/guide-stoat/src/steps/09-actions/TreePanel.tsx
apps/guide-stoat/src/steps/09-actions/commands.ts
apps/guide-stoat/src/steps/09-actions/drawBox.ts
apps/guide-stoat/src/steps/09-actions/edits.ts
apps/guide-stoat/src/steps/09-actions/menus.ts
<!-- done: 12 findings, files read: 11 -->
