## Adding a box after deleting an earlier box overlaps a surviving box
- where: apps/guide-stoat/src/steps/12-gestures/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then Add box again. The surviving count is one, so the new Box 2 lands directly over the existing Box 2 instead of filling the vacant first slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: occupancy inferred from count
- confidence: sure

## A history restore failure reports that Open failed after replacing the document
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:24 (openFromFile)
- scenario: Open a saved document with a matching scene fingerprint and a history entry the current history decoder cannot rebuild. The scene loads, strict history restore throws, and the status says the file could not be opened even though the prior document has already been replaced. Preserve the prior document on failure or report that the scene opened without its history.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene committed before fallible history restore
- confidence: sure

## The Start color slider displays blue for colors it cannot represent
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:186 (StoatEditor)
- scenario: Use Recolor until Start receives the original Done gradient, or Paint Start with a custom color outside the slider palette. An out-of-palette fill is shown as the first blue swatch, including in the thumb's value text, instead of reflecting that no slider value matches.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unknown color clamped to first swatch
- confidence: sure

## The Start color slider stays enabled after Start is deleted
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:183 (StoatEditor)
- scenario: Select Start and Delete, then use the Start color slider. The control still presents an editable color, but every input is discarded by setBoxColor because Start is missing. Disable the control while its target is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target availability check
- confidence: sure

## Move group and Turn group offer a write that a locked group refuses
- where: apps/guide-stoat/src/steps/12-gestures/commands.ts:35 (commandsOf)
- scenario: Lock the original group in Paint order and choose Arrange → Turn group or Move group. The group still exists, so the command is enabled and enters setPose, whose lock guard refuses the write by throwing. The menu should disable either command with a lock reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: enabled checks existence only
- confidence: sure

## Add box remains enabled on a locked boxes layer
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:131 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while the row still has room, then press Add box. The count check passes but scene.add refuses writes to the locked layer. The action should refuse before invoking the edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enabled ignores destination layer lock
- confidence: sure

## The color slider attempts writes to locked Start
- where: apps/guide-stoat/src/steps/12-gestures/edits.ts:69 (setBoxColor)
- scenario: Lock Start in Paint order and move its color slider. The slider still sends input and scene.update throws at the lock guard. The slider should disable while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: line
- cause: editability ignores target lock
- confidence: sure

## Recolor attempts to overwrite locked boxes
- where: apps/guide-stoat/src/steps/12-gestures/edits.ts:47 (recolor)
- scenario: Lock Start and choose Edit → Recolor. Recolor builds a setData for Start anyway, and the default commit adapter routes it to scene.update, which refuses a locked node. Recolor should check editability before building its cycle or refuse when the cycle includes locked boxes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edit set ignores locks
- confidence: sure

## Releasing outside the canvas can leave a pointer held by the gesture log
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:50 (watchGestures)
- scenario: In this gesture-only step, press the mouse just inside the canvas edge, move straight outside beyond the drag threshold and release over the sidebar. The document listener drops both outside samples because their targets are outside the canvas. Moving back inside with no button down can then spend the buffered press and log a drag after release. After a press inside, the watch should track that pointer through its outside moves and release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target filter applied to held pointer events
- confidence: sure

## A two-finger gesture is counted twice when the first finger lifts
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:38 (watchGestures)
- scenario: Put two fingers on the canvas and move them together, then lift one. The recognizer emits a multitouch start and a commit for the same episode. Both are forwarded, and the route formatter drops the end marker, so the log shows one multitouch route with a count of two. Count the start once and handle the commit as the end of that gesture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lifecycle events counted as new gestures
- confidence: sure

## Replacing the canvas handle reuses keys still held by the log
- where: apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx:49 (GestureLog)
- scenario: Collect rows, then replace the canvas handle while the log stays mounted. The watch starts numbering from zero again while the previous rows remain. A different next route can insert a duplicate React key, leaving row reconciliation ambiguous. Keep the counter for the component's lifetime or reset the rows with the watch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: key counter lifetime shorter than log state
- confidence: sure

## Resizing the sidebar can push it beyond the guide frame
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.css:49 (.stoat-body)
- scenario: In the chapter's 832-pixel embed, drag the sidebar seam toward its 480-pixel maximum. The fixed 560-pixel canvas and nonshrinking sidebar already require 1040 pixels before padding or the seam, so the sidebar extends beyond the frame. Fit the split to the available width or provide a deliberate overflow layout.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: design
- cause: resize bounds independent of available width
- confidence: sure

## Duplicating opening boxes consumes Add box slots without filling the row
- where: apps/guide-stoat/src/steps/12-gestures/edits.ts:24 (addedBoxesOf)
- scenario: Duplicate Start before using Add box. Its copy has a fresh id but is still in the upper part of the page. Add box therefore skips the first lower slot. With four duplicates the row is reported full while all its slots remain empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: non-opening box ids mistaken for occupied row slots
- confidence: sure

## Deeply nested box rows lose all indentation
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.css:75 (.stoat-list)
- scenario: Add and group boxes, repeatedly grouping the resulting group with another box until an inner box reaches depth four. SelectionList supplies that depth, but the stylesheet stops at depth three, so the inner row returns to root indentation and misrepresents the hierarchy.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/12-gestures/SelectionList.tsx
- size: function
- cause: indentation rules cover only three depths
- confidence: sure

## Files read
apps/guide-stoat/src/steps/12-gestures/ActionButton.tsx
apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx
apps/guide-stoat/src/steps/12-gestures/HistoryPanel.tsx
apps/guide-stoat/src/steps/12-gestures/PageCaption.tsx
apps/guide-stoat/src/steps/12-gestures/SelectionList.tsx
apps/guide-stoat/src/steps/12-gestures/Stoat.css
apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
apps/guide-stoat/src/steps/12-gestures/TreePanel.tsx
apps/guide-stoat/src/steps/12-gestures/commands.ts
apps/guide-stoat/src/steps/12-gestures/drawBox.ts
apps/guide-stoat/src/steps/12-gestures/edits.ts
apps/guide-stoat/src/steps/12-gestures/file.ts
apps/guide-stoat/src/steps/12-gestures/menus.ts
apps/guide-stoat/src/steps/12-gestures/paint.ts
apps/guide-stoat/src/steps/12-gestures/watchGestures.ts

<!-- done: 14 findings, files read: 15 -->
