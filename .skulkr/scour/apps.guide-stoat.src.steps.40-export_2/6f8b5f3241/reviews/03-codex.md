## Add box inserts into a locked lane
- where: apps/guide-stoat/src/steps/40-export/edits.ts:32 (canAddBox)
- scenario: Lock the empty lane in Paint order and press B. Add box still sees a free slot and tries to insert a child and relayout the lane. The command should refuse edits to a locked lane.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: function
- cause: eligibility checks only capacity
- confidence: sure

## A modifier click on a connection handle claims the press without handling the click
- where: apps/guide-stoat/src/steps/40-export/connect.ts:119 (connectContribution)
- scenario: Hold Shift or Ctrl and click a connection handle without dragging. The handle claims the press, but the click binding only matches unmodified clicks, so the dispatcher drops the claimed click. The no-op grab binding should consume the same modifier clicks the handle claims.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: line
- cause: click and drag bindings disagree on modifiers
- confidence: sure

## Connect snaps to boxes hidden inside a collapsed group
- where: apps/guide-stoat/src/steps/40-export/centers.ts:13 (BOX_CENTERS.collect)
- scenario: Enable group collapse, zoom out until Work and Done are represented by their group, and drag a connection from Start toward the group. The hidden children still offer center marks, but the view picks the group at the snapped point and the drop makes no link. A box that the view does not draw should offer no snap center.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/centers.ts
- size: line
- cause: center collection ignores the view's drawnAs filter
- confidence: sure

## Recolor silently fails for all boxes when any box is locked
- where: apps/guide-stoat/src/steps/40-export/edits.ts:59 (recolor)
- scenario: Lock Work in Paint order, then run Recolor while Start and the other boxes remain editable. Recolor sends a data update for Work. The scene rejects the locked update and rolls back the batch, and Recolor ignores the false result. The action should restrict the rotation to editable boxes or explain why it cannot run.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: function
- cause: unchecked locked operands and ignored batch failure
- confidence: sure

## Dragging Start's color slider throws while Start is locked
- where: apps/guide-stoat/src/steps/40-export/edits.ts:79 (setBoxColor)
- scenario: Lock Start in Paint order and move the Start's color slider. The slider remains interactive and setBoxColor calls scene.update, whose lock guard throws. The slider should refuse the edit while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/toolbars.tsx
- size: function
- cause: direct color setter omits the lock check
- confidence: sure

## A paste that succeeds leaves the previous omission message on screen
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:209 (StoatEditor)
- scenario: Copy a link without its boxes and paste, then copy and paste a standalone box successfully. The status still says Paste left out a node because the omission callback is called only for a nonempty omission list. A subsequent successful paste should clear the old omission status.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/clipboard.ts
- size: function
- cause: status changes only when a paste omits nodes
- confidence: sure

## Hiding a page in Paint order leaves its paper visible
- where: apps/guide-stoat/src/steps/40-export/TreePanel.tsx:66 (TreePanel)
- scenario: Clear the visibility checkbox for page 2. Its content disappears but the white page stays on both canvases. The checkbox marks the page hidden, while the separately drawn paper still receives every placed page regardless of the page node's visibility.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: paper rendering ignores page visibility
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/Stoat.tsx
apps/guide-stoat/src/steps/40-export/StylePanel.tsx
apps/guide-stoat/src/steps/40-export/TreePanel.tsx
apps/guide-stoat/src/steps/40-export/arrange.ts
apps/guide-stoat/src/steps/40-export/centers.ts
apps/guide-stoat/src/steps/40-export/clipboard.ts
apps/guide-stoat/src/steps/40-export/commands.ts
apps/guide-stoat/src/steps/40-export/connect.ts
apps/guide-stoat/src/steps/40-export/cursors.ts
apps/guide-stoat/src/steps/40-export/document.ts
apps/guide-stoat/src/steps/40-export/drawBox.ts
apps/guide-stoat/src/steps/40-export/edits.ts
<!-- done: 7 findings, files read: 12 -->
