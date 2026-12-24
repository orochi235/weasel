## Canceling a color drag can replace Start's gradient with blue
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:141 (StoatEditor)
- scenario: Click Recolor to give Start the gradient, drag the slider to another swatch, then press Escape → Slider rolls back through onInput with its initial index of 0, which writes solid blue. Cancel should restore the actual gradient and discard the drag's history writes. Cancellation also skips the onChange callback that seals the entry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: function
- cause: rollback tracks a swatch index instead of the original scene edit
- confidence: sure

## A short viewport collapses the sidebar's scrollable area
- where: apps/guide-stoat/src/steps/07-history/Stoat.css:43 (.stoat-body)
- scenario: Open the step in a short window or zoom the browser until the wrapped toolbars take the available height → the body can shrink to zero and the scrollable sidebar has no visible area, even though the nonshrinking stage still overflows into the outer step scroller.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.css
- size: line
- cause: sidebar height constrained by a body with zero minimum height
- confidence: likely

## Add box throws when the boxes layer is locked
- where: apps/guide-stoat/src/steps/06-ops/edits.ts:32 (addBox)
- scenario: Lock the boxes layer in Paint order before filling all four slots, then click Add box → the enabled button calls scene.add, whose layer lock guard throws. The command should be unavailable while its destination layer is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx, apps/guide-stoat/src/steps/07-history/Stoat.tsx, apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: line
- cause: add availability checks only the slot count
- confidence: sure

## Move group and Turn group throw on a locked group
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:108 (StoatEditor)
- scenario: Lock the opening group in Paint order and press Move group or Turn group → scene.setPose throws. Both commands should be unavailable for an effectively locked group.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: line
- cause: pose controls omit the scene lock check
- confidence: sure

## The color slider accepts edits on locked Start
- where: apps/guide-stoat/src/steps/07-history/edits.ts:75 (setBoxColor)
- scenario: Lock Start in Paint order and press an arrow key on its color slider → the enabled slider calls scene.update, which throws. The control should refuse edits while Start is effectively locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/Stoat.tsx, apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: line
- cause: slider editability ignores the scene lock
- confidence: sure

## Ungroup throws when a selected group has a locked member
- where: apps/guide-stoat/src/steps/08-selection/Stoat.tsx:141 (StoatEditor)
- scenario: Lock Work in Paint order, select its unlocked group in Boxes, and click Ungroup → the toolbar enables the command because the selection includes a group, then ungroupSelection tries to move Work and the scene throws. Ungroup should be disabled when a member it must move is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/groups.ts
- size: function
- cause: ungroup availability checks group kind alone
- confidence: sure

## Delete box stays enabled when a locked label prevents removing its box
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:128 (StoatEditor)
- scenario: Add a box, expand its Paint order row, and lock only its label. Click Delete box → the command is enabled by the added-box count, but removal checks the entire cascade and refuses the locked label. The button should reflect whether the complete box can be removed.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx, apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: function
- cause: delete availability ignores the removal closure
- confidence: sure

## Recolor stays enabled when a locked box prevents the rotation
- where: apps/guide-stoat/src/steps/07-history/edits.ts:57 (recolor)
- scenario: Lock Done and press Recolor → the batch includes an update to Done, which the scene refuses. The rotation cannot complete while any participating box is locked, but the command is still offered as available.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx, apps/guide-stoat/src/steps/07-history/Stoat.tsx, apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: function
- cause: affected boxes are chosen without testing editability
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
<!-- done: 8 findings, files read: 14 -->
