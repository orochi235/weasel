## Add box stays enabled for a locked lane and throws
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:32 (canAddBox)
- scenario: Lock the lane in Paint order while it has room, then click Add box. The availability check passes, but scene.add refuses the locked parent and throws. The command should be disabled with a reason.
- evidence: read
- severity: medium
- size: function
- cause: availability checks capacity without checking locks
- confidence: sure

## Locking Start leaves its color slider active and dragging it throws
- where: apps/guide-stoat/src/steps/46-chart/toolbars.tsx:89 (HistoryBar)
- scenario: Lock Start in Paint order and drag Start's color. The slider calls setBoxColor and scene.update refuses the lock. After deleting Start or opening the large document, the same slider remains active and changes nothing. It should be unavailable in both states.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/edits.ts
- size: function
- cause: slider assumes its hard-coded target is editable
- confidence: sure

## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:59 (recolor)
- scenario: Lock Start in Paint order and invoke Edit → Recolor. The operation includes a setData for Start, which scene.update refuses. Recolor should account for the locked box before attempting the batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/commands.ts
- size: function
- cause: role-only filtering for a document-wide edit
- confidence: sure

## Duplicating a box bypasses the lane's four-box limit
- where: apps/guide-stoat/src/steps/46-chart/lane.ts:19 (LaneDrops)
- scenario: Fill the lane with four boxes using Add box, select one of them, and run Duplicate from the toolbar. Duplicate copies the subtree under the same parent without asking canDropInto, and the row layout arranges all five children. Add box and drag-in both refuse that fifth child.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/duplicate.ts
- size: design
- cause: capacity is enforced on drop and Add box only
- confidence: sure

## An earlier Open can overwrite a later document replacement
- where: apps/guide-stoat/src/steps/46-chart/file.ts:35 (openFromFile)
- scenario: Choose a large saved file and invoke New or Open again while its text is still being read. When the earlier file finishes reading it loads into the shared scene and restores its history over the later document. A superseded Open should leave the newer document alone.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/commands.ts
- size: design
- cause: asynchronous Open commits without tracking document replacement
- confidence: sure

## Overlapping boxes reverse the connector's arrow
- where: apps/guide-stoat/src/steps/46-chart/link.ts:30 (endsOf)
- scenario: Connect two 120-wide boxes, then move them so their horizontal ranges are 0–120 and 100–220 with equal center heights. Both centers lie outside the opposite box, so the connector runs from x=120 back to x=100 and the arrow points away from the destination's center. With no gap for the connector, it should not draw a reversed segment.
- evidence: read
- severity: low
- size: function
- cause: endpoint clipping does not check whether the clipped segment reversed
- confidence: sure

## Modified clicks on exclusive connection handles have no receiver
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:120 (connectContribution)
- scenario: Hold Shift to constrain a connection, press a handle, then release before crossing the drag threshold. The exclusive handle claims the press, but the grab binding only matches an unmodified click, so the dispatcher drops the claimed click and warns in development. The handle should absorb the click just as it does without Shift.
- evidence: read
- severity: low
- size: line
- cause: the exclusive claim covers more modifiers than its click binding
- confidence: sure

## Files read

apps/guide-stoat/src/steps/46-chart/connect.ts
apps/guide-stoat/src/steps/46-chart/cursors.ts
apps/guide-stoat/src/steps/46-chart/document.ts
apps/guide-stoat/src/steps/46-chart/drawBox.ts
apps/guide-stoat/src/steps/46-chart/edits.ts
apps/guide-stoat/src/steps/46-chart/exporting.ts
apps/guide-stoat/src/steps/46-chart/file.ts
apps/guide-stoat/src/steps/46-chart/fonts.ts
apps/guide-stoat/src/steps/46-chart/handle.ts
apps/guide-stoat/src/steps/46-chart/icons.ts
apps/guide-stoat/src/steps/46-chart/label.ts
apps/guide-stoat/src/steps/46-chart/lane.ts
apps/guide-stoat/src/steps/46-chart/large.ts
apps/guide-stoat/src/steps/46-chart/link.ts
apps/guide-stoat/src/steps/46-chart/menus.ts
apps/guide-stoat/src/steps/46-chart/paint.ts
apps/guide-stoat/src/steps/46-chart/prefs.ts
apps/guide-stoat/src/steps/46-chart/preset.ts
apps/guide-stoat/src/steps/46-chart/properties.ts
apps/guide-stoat/src/steps/46-chart/rulers.ts
apps/guide-stoat/src/steps/46-chart/shell.ts
apps/guide-stoat/src/steps/46-chart/stencilDrop.ts
apps/guide-stoat/src/steps/46-chart/stencilHandler.ts
apps/guide-stoat/src/steps/46-chart/stencils.ts
apps/guide-stoat/src/steps/46-chart/theme.ts
apps/guide-stoat/src/steps/46-chart/toolbars.tsx
apps/guide-stoat/src/steps/46-chart/tools.ts

<!-- done: 7 findings, files read: 27 -->
