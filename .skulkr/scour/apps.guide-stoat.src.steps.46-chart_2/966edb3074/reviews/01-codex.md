## Links reverse direction when two boxes overlap without covering each other's centers
- where: apps/guide-stoat/src/steps/46-chart/link.ts:30 (endsOf)
- scenario: Draw two 120×80 boxes on the same row with their left edges 80 units apart, then connect left to right. Both centers are outside the opposite box, but the source edge is 40 units to the right of the destination edge. The path travels left and puts the arrowhead on the destination's left edge pointing out of it. The link should be suppressed while there is no gap along its route.
- evidence: read
- severity: medium
- size: function
- cause: independent edge intersections without checking their order
- confidence: sure

## Add box stays enabled for a locked lane and throws when invoked
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:32 (canAddBox)
- scenario: Lock the opening lane in Paint order while it still has room, then press B. The command's enabled check checks only capacity. Its first scene.add attempts to insert under the locked lane and throws. The command should refuse with a reason before starting the edit.
- evidence: read
- severity: medium
- size: line
- cause: capacity check omits the destination lock
- confidence: sure

## Duplicate can put a fifth box into a four-slot lane
- where: apps/guide-stoat/src/steps/46-chart/lane.ts:18 (LaneDrops)
- scenario: Fill the lane using Add box, then select one of its children and run Duplicate. The duplicate action's copyOps retains the original parent and inserts directly, so the slot layout arranges five children even though dragging a fifth box in gives “The lane is full.” The same capacity rule should govern both ways of adding children.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/edits.ts, packages/editing/src/actions/edit/duplicate.ts
- size: design
- cause: capacity policy lives only in drag and Add box checks
- confidence: sure

## Recolor fails for every box when a single box is locked
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:59 (recolor)
- scenario: Lock Work using Paint order, then choose Recolor in the Edit menu. The enabled command queues a setData for Work along with the other boxes. The scene throws on the locked write and rolls back the batch. Recolor should account for locks before attempting any writes and report when the requested rotation cannot run.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/commands.ts
- size: function
- cause: unfiltered write set and no command preflight
- confidence: sure

## Start's color slider still accepts input when its edit cannot run
- where: apps/guide-stoat/src/steps/46-chart/toolbars.tsx:89 (HistoryBar)
- scenario: Open the 50,000-box document or delete Start. The slider still announces the first swatch as Start's color and accepts input even though setBoxColor returns immediately. If Start is locked in Paint order, moving the enabled slider instead throws from scene.update. The control should be unavailable in both states.
- evidence: read
- severity: medium
- size: function
- cause: the slider derives a fallback value without checking target availability
- confidence: sure

## The color slider reports blue for a Start box filled with a different paint
- where: apps/guide-stoat/src/steps/46-chart/toolbars.tsx:90 (HistoryBar)
- scenario: Paint Start an off-palette color using the Paint toolbar, or give Start the opening gradient using Recolor. colorIndexOf returns -1, but the slider presents its first swatch and announces that swatch as the actual value. An off-palette fill needs a distinct displayed state.
- evidence: read
- severity: low
- size: function
- cause: unrecognized fill is clamped to the first swatch
- confidence: sure

## A pending Open can overwrite a newer document
- where: apps/guide-stoat/src/steps/46-chart/file.ts:30 (openFromFile)
- scenario: Choose a large saved Stoat file, then invoke New while the file's asynchronous text read is pending. The picker has closed and New loads immediately. When the older read finishes, Open unconditionally replaces the new document and reports success. Document replacement should honor the later command.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/commands.ts
- size: function
- cause: asynchronous document load has no supersession check
- confidence: likely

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
