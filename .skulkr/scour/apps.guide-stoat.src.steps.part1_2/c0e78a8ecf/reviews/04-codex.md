## The color slider announces blue after Recolor gives Start a gradient

- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:140 (StoatEditor)
- scenario: Click Recolor from the opening scene. Done's gradient moves to Start, but the slider reports the first palette color. Pressing Home cannot apply blue because the thumb already has value zero.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: function
- cause: Unlisted paint represented as palette index zero
- confidence: sure

## The sidebar resize range can push controls outside the guide frame

- where: apps/guide-stoat/src/steps/07-history/Stoat.css:41 (.stoat-body)
- scenario: In a 900px guide frame, widen Panels to 480px. The 560px stage and nonshrinking sidebar require over 1040px with the seam, so panel controls leave the visible frame and require horizontal scrolling.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.css
- size: design
- cause: Fixed stage and sidebar widths with no frame-aware layout
- confidence: sure

## Locking the boxes layer leaves Add box enabled

- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:127 (StoatEditor)
- scenario: Lock the boxes layer in Paint order, then click Add box. The scene rejects insertion into the locked layer and throws from the button handler. The control should be unavailable while insertion is prohibited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: line
- cause: Add eligibility checks capacity only
- confidence: sure

## Move group and Turn group can throw after locking the group

- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:108 (StoatEditor)
- scenario: Lock the group row, then click Move group or Turn group. Scene.setPose rejects the write with an exception. The controls should respect the group's effective lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: line
- cause: Pose controls omit effective lock checks
- confidence: sure

## The color slider writes to a locked Start box

- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:141 (StoatEditor)
- scenario: Lock Start in Paint order and drag its color slider. Scene.update throws on the first new color. The slider should be disabled while Start is effectively locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: line
- cause: Color control omits effective lock check
- confidence: sure

## Delete box remains enabled when the newest added box or its label is locked

- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:128 (StoatEditor)
- scenario: Add one box and lock its label row in Paint order, then click Delete box. The scene refuses removal of the locked descendant. The button should reflect whether the whole deletion can proceed.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: function
- cause: Deletion eligibility ignores locks in the removal closure
- confidence: sure

## Recolor aborts when any box is locked

- where: apps/guide-stoat/src/steps/06-ops/edits.ts:62 (recolor)
- scenario: Lock Work using Paint order, then click Recolor. The batch includes a data write to Work and throws through the scene adapter. Recolor should decline before submitting an edit it cannot apply.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx, apps/guide-stoat/src/steps/07-history/edits.ts, apps/guide-stoat/src/steps/07-history/Stoat.tsx, apps/guide-stoat/src/steps/08-selection/edits.ts, apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: function
- cause: Recolor submits writes without checking effective locks
- confidence: sure

## Step 6 attempts to delete a locked box subtree

- where: apps/guide-stoat/src/steps/06-ops/edits.ts:51 (deleteBox)
- scenario: Add Box 1, lock its label in Paint order, and click Delete box. The delete cascades to the label and the scene throws. The control should refuse the deletion before sending the op.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: function
- cause: Delete ignores locks in the removal closure
- confidence: sure

## Canceling a color drag can destroy Start's gradient

- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:141 (StoatEditor)
- scenario: Recolor once, drag Start's color thumb to purple, and press Escape. The slider rolls back to the starting thumb value of zero, which writes solid blue. Escape should restore the gradient that was present before the drag.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: design
- cause: Rollback stores the thumb index instead of the original paint
- confidence: sure

## Ungroup stays enabled when a locked child prevents the operation

- where: apps/guide-stoat/src/steps/08-selection/Stoat.tsx:141 (StoatEditor)
- scenario: Lock Work, select its otherwise unlocked group in Boxes, and click Ungroup. Ungroup attempts to move Work and the scene throws. The button should account for writable children before offering the command.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/groups.ts
- size: function
- cause: Ungroup eligibility tests group kind only
- confidence: sure

## Grouping can make Delete box remove an older box and leave the next add slot occupied

- where: apps/guide-stoat/src/steps/08-selection/Stoat.tsx:138 (StoatEditor)
- scenario: Add Boxes 1 through 3, group Boxes 1 and 3, then delete twice. Grouping places those members after Box 2 in paint order, so deletion takes Box 3 then Box 1, leaving Box 2. The next add uses count one and places another Box 2 in the occupied slot. Deletion should follow creation order and insertion should use a free slot.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/edits.ts
- size: design
- cause: Paint order substitutes for creation order and count substitutes for slot occupancy
- confidence: sure

## Activating a hidden or locked Boxes row clears an unrelated selection

- where: apps/guide-stoat/src/steps/08-selection/SelectionList.tsx:41 (SelectionList)
- scenario: Lock Work in Paint order, select Start in Boxes, then plain-click Work. The row invokes selection replacement with Work and the scene filters Work out, clearing Start. An unavailable row should be marked unavailable and leave the existing selection intact.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: Rows ignore effective selection eligibility
- confidence: sure

## Files read

apps/guide-stoat/src/steps/06-ops/edits.ts
apps/guide-stoat/src/steps/07-history/HistoryPanel.tsx
apps/guide-stoat/src/steps/07-history/PageCaption.tsx
apps/guide-stoat/src/steps/07-history/Stoat.css
apps/guide-stoat/src/steps/07-history/Stoat.tsx
apps/guide-stoat/src/steps/07-history/TreePanel.tsx
apps/guide-stoat/src/steps/07-history/drawBox.ts
apps/guide-stoat/src/steps/07-history/edits.ts
apps/guide-stoat/src/steps/08-selection/HistoryPanel.tsx
apps/guide-stoat/src/steps/08-selection/PageCaption.tsx
apps/guide-stoat/src/steps/08-selection/SelectionList.tsx
apps/guide-stoat/src/steps/08-selection/Stoat.css
apps/guide-stoat/src/steps/08-selection/Stoat.tsx
apps/guide-stoat/src/steps/08-selection/TreePanel.tsx

<!-- done: 12 findings, files read: 14 -->
