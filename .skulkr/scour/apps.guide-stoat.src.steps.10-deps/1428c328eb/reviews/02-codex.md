## The fifth level of nested boxes loses its indentation
- where: apps/guide-stoat/src/steps/10-deps/Stoat.css:77 (selection-list depth rules)
- scenario: Repeatedly group the current group with another box. Once a box has four ancestors, its row returns to the root inset instead of being indented one step further.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/10-deps/SelectionList.tsx
- size: line
- cause: CSS only handles depths one through three
- confidence: sure

## Add box places a replacement on top of a surviving box
- where: apps/guide-stoat/src/steps/10-deps/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The remaining count is one, so the new box lands directly on Box 2 at x=180 with the same label and color. The vacant first slot is at x=40.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.tsx
- size: function
- cause: box count used as a free-slot index
- confidence: sure

## Duplicating opening boxes can exhaust Add box without filling the row
- where: apps/guide-stoat/src/steps/10-deps/edits.ts:25 (addedBoxesOf)
- scenario: Duplicate Start four times without using Add box. The copies have new ids and the box role, so Add box reports that the row is full even though no boxes were placed in its slots.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.tsx
- size: function
- cause: every non-opening box is counted as a row insertion
- confidence: sure

## Add box stays enabled when its destination layer is locked
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:114 (StoatEditor)
- scenario: With room in the row, lock the boxes layer in Paint order and press Add box. The action remains enabled and reaches scene.add, which throws because the destination layer is locked. The command should refuse with a reason before running.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: admission checks capacity only
- confidence: sure

## Move group and Turn group stay enabled for a locked group
- where: apps/guide-stoat/src/steps/10-deps/commands.ts:32 (commandsOf)
- scenario: Lock the opening group in Paint order and choose Arrange → Move group or Turn group. Both actions still pass enabled, then scene.setPose throws under the lock guard. Both commands should refuse with a reason.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pose commands check existence without checking effective lock
- confidence: sure

## Recolor fails when any box is locked
- where: apps/guide-stoat/src/steps/10-deps/edits.ts:47 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor. Recolor remains available, builds a setData operation for Work, and reaches a scene write that the lock guard refuses. An all-box rotation should be disabled with a reason when one of its required writes is forbidden.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/commands.ts
- size: line
- cause: recolor target enumeration and command admission ignore locks
- confidence: sure

## Start's color slider still accepts edits when Start cannot be edited
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:165 (StoatEditor)
- scenario: Lock Start in Paint order and move its color slider. The enabled control calls scene.update through setBoxColor and throws. Deleting Start also leaves the slider enabled, but then every edit silently does nothing. The slider should be disabled in both states.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: slider availability does not track its target
- confidence: sure

## Start's color slider announces blue for a gradient or custom paint
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:168 (StoatEditor)
- scenario: Choose Recolor once on the opening scene so Start inherits Done's gradient, or Paint Start with a color outside the six presets. The slider shows and announces the first blue preset even though Start has a different fill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing preset index coerced to the first swatch
- confidence: sure

## Escape leaves the Start color drag applied
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:169 (StoatEditor)
- scenario: Drag the Start color slider through several colors and press Escape. The slider's cancel path has no app handler, so scene writes already made by onInput remain applied and the history entry is left unsealed. Escape should restore the pre-drag fill and close the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/edits.ts
- size: function
- cause: live writes with a commit callback but no rollback callback
- confidence: likely

## Files read

apps/guide-stoat/src/steps/10-deps/ActionButton.tsx
apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx
apps/guide-stoat/src/steps/10-deps/PageCaption.tsx
apps/guide-stoat/src/steps/10-deps/SelectionList.tsx
apps/guide-stoat/src/steps/10-deps/Stoat.css
apps/guide-stoat/src/steps/10-deps/Stoat.tsx
apps/guide-stoat/src/steps/10-deps/TreePanel.tsx
apps/guide-stoat/src/steps/10-deps/commands.ts
apps/guide-stoat/src/steps/10-deps/drawBox.ts
apps/guide-stoat/src/steps/10-deps/edits.ts
apps/guide-stoat/src/steps/10-deps/menus.ts
apps/guide-stoat/src/steps/10-deps/paint.ts

<!-- done: 9 findings, files read: 12 -->
