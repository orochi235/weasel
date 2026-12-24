## Locking the group leaves Move group and Turn group able to throw
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:106 (StoatEditor)
- scenario: Lock the original group or its boxes layer in Paint order, then press Move group or Turn group. Both buttons still call setPose on the locked group, which rejects the write with an exception. The controls should be unavailable while that group is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: line
- cause: pose controls ignore effective lock state
- confidence: sure

## Escape replaces Start's gradient with blue and leaves the canceled color edit in history
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:136 (StoatEditor)
- scenario: Press Recolor on the opening scene to give Start Done's gradient. Begin a color drag, then press Escape. The slider rolls back to its starting thumb value of zero, which the onInput handler writes as solid blue. The original gradient should return and the canceled drag should leave no undo entry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: design
- cause: also uses the quantized display value as rollback state and only closes coalescing on commit
- confidence: sure

## Add box stays available when the boxes layer is locked
- where: apps/guide-stoat/src/steps/06-ops/edits.ts:29 (addBox)
- scenario: Lock the boxes layer in Paint order, then press Add box with room left. The batch calls scene.add on a locked layer and the layer guard throws. The command should be unavailable until the layer is unlocked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx, apps/guide-stoat/src/steps/07-history/Stoat.tsx, apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: line
- cause: add eligibility checks capacity alone
- confidence: sure

## Recolor attempts to change locked boxes
- where: apps/guide-stoat/src/steps/06-ops/edits.ts:56 (recolor)
- scenario: Lock Work in Paint order and press Recolor. The fill cycle still includes Work, so the commit adapter calls scene.update on the locked node and the edit fails. The command should account for locked participants before offering the cycle.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/edits.ts, apps/guide-stoat/src/steps/08-selection/edits.ts
- size: function
- cause: the fill cycle includes every box regardless of lock state
- confidence: sure

## Delete box attempts to remove a locked label with its box
- where: apps/guide-stoat/src/steps/06-ops/edits.ts:47 (deleteBox)
- scenario: Add a box, lock just its label in Paint order, and press Delete box. The button is enabled, but scene.remove refuses the deletion because the removal closure includes that locked label. The command should account for the entire subtree before offering deletion.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/edits.ts, apps/guide-stoat/src/steps/08-selection/edits.ts
- size: function
- cause: delete eligibility ignores the removal closure's locks
- confidence: sure

## The color slider still writes to Start after Start is locked
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:141 (StoatEditor)
- scenario: Lock Start in Paint order and press Right on its color slider. The slider calls setBoxColor, which calls scene.update and throws at the lock guard. The slider should be held while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: line
- cause: the slider has no lock-state gate
- confidence: sure

## Ungroup is enabled for a group with a locked member
- where: apps/guide-stoat/src/steps/08-selection/Stoat.tsx:141 (StoatEditor)
- scenario: Lock Work in Paint order, select Group (Work, Done) in Boxes, and press Ungroup. The group itself is selectable, so the button is enabled, but ungroupSelection calls scene.move on Work and throws. The command should check whether the members can be moved before offering to dissolve the group.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/groups.ts
- size: function
- cause: enabling the command checks the selected group alone
- confidence: sure

## Grouping can make Delete box remove an older box and leave an occupied slot for Add box
- where: apps/guide-stoat/src/steps/08-selection/Stoat.tsx:137 (StoatEditor)
- scenario: Add Boxes 1, 2, and 3, then group Boxes 1 and 3. The new group sits after Box 2, so the added boxes now read 2, 1, 3 in paint order. Press Delete box twice. It deletes 3 and then 1, although 2 was added later than 1. Press Add box and the count-based allocator makes another Box 2 at the surviving Box 2's coordinates. Deletion should follow creation order and adding should use an unoccupied slot.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/edits.ts
- size: design
- cause: paint order and box count serve as creation order and slot occupancy
- confidence: sure

## Resizing the sidebar stops moving its divider once the two panes fill the frame
- where: apps/guide-stoat/src/steps/07-history/Stoat.css:13 (.stoat-stage)
- scenario: In a 900px-wide guide frame, drag the sidebar divider left to widen the sidebar. Once the 560px canvas, padding, divider, and sidebar fill the frame, the canvas's auto margin reaches zero. The divider stays put as the sidebar continues growing to 480px off the right edge, so the drag loses its visible seam and pushes panel content outside the frame. Resizing should keep the divider and sidebar within the available layout.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/08-selection/Stoat.css
- size: design
- cause: fixed canvas and sidebar widths outgrow the frame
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

<!-- done: 9 findings, files read: 14 -->
