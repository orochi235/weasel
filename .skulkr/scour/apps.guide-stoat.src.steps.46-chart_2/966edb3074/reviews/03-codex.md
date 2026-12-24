## Modified clicks on connection handles have no binding
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:120 (connectContribution)
- scenario: Hold Shift or Ctrl and click a selected box’s handle without dragging. The handle claims the press, but the click binding matches only an unmodified press, so the dispatcher drops the claimed click instead of absorbing it as intended.
- evidence: read
- severity: low
- size: line
- cause: click binding omits supported modifiers
- confidence: sure

## A canceled color drag replaces a custom fill with the first swatch
- where: apps/guide-stoat/src/steps/46-chart/toolbars.tsx:103 (HistoryBar)
- scenario: Paint Start with a color outside the six swatches, drag its color slider, then press Escape. The slider restores its starting index through onInput. The starting index was forced to zero, so the box becomes blue instead of recovering its custom fill. The same issue affects the gradient Recolor can move onto Start.
- evidence: read
- severity: medium
- size: function
- cause: slider rollback stores a fallback index instead of the original fill
- confidence: sure

## The color slider remains active when Start cannot be edited
- where: apps/guide-stoat/src/steps/46-chart/toolbars.tsx:99 (HistoryBar)
- scenario: Lock Start and move its color slider. The input calls setBoxColor, which reaches scene.update and throws on the locked node. After deleting Start or opening the large document, the same slider still offers edits but silently does nothing. The control should be disabled when its target is absent or locked.
- evidence: read
- severity: medium
- size: function
- cause: slider omits target availability check
- confidence: sure

## Overlapping boxes can reverse a link’s arrow
- where: apps/guide-stoat/src/steps/46-chart/link.ts:34 (endsOf)
- scenario: Connect two 120-by-80 boxes on the same row, then move them so their centers are 90 units apart. Both centers remain outside the opposite box, but the source exit lies 60 units along the center line and the target entry lies only 30 units along it. The segment now points back toward the source. The link should hide while there is no gap for it to span.
- evidence: read
- severity: medium
- size: function
- cause: edge intersections are checked independently without checking their order
- confidence: sure

## A link aimed at a rounded corner stops outside the box
- where: apps/guide-stoat/src/steps/46-chart/link.ts:24 (edgeToward)
- scenario: Connect two default 120-by-80 boxes whose centers are offset by 180 horizontally and 120 vertically. The ray meets each rectangular corner, where the box painter has cut away a radius-10 corner. The arrow ends in the blank area outside the destination instead of touching its outline.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/drawBox.ts
- size: function
- cause: endpoint geometry uses square corners for rounded boxes
- confidence: sure

## Add Box can create duplicate numbered labels after a deletion
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The surviving box count is one, so the new box is also labeled Box 2. Numbering should avoid reusing a surviving box's label.
- evidence: read
- severity: low
- size: function
- cause: live box count is used as the next label number
- confidence: sure

## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:60 (recolor)
- scenario: Lock Start in Paint order and choose Edit → Recolor. The command still includes Start in its rotation and sends a setData operation that scene.update refuses. The command should respect the lock when deciding whether it can run and which boxes it can recolor.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/commands.ts
- size: function
- cause: recolor builds operands without checking editability
- confidence: sure

## Add Box remains enabled when the lane is locked
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:32 (canAddBox)
- scenario: Lock the lane in Paint order while it has a free slot. Add Box still reports that it can run and attempts to insert into the locked parent. It should refuse with the lock reason before starting the edit.
- evidence: read
- severity: medium
- size: line
- cause: admission checks capacity but omits the lock
- confidence: likely

## Open accepts a generic snapshot with invalid Stoat box data
- where: apps/guide-stoat/src/steps/46-chart/file.ts:35 (openFromFile)
- scenario: Save a Stoat document, remove one box's stroke field in the JSON, then reopen it. The generic scene decoder checks the envelope and snapshot structure without checking Stoat's BoxData. Open can replace the document and report success even though the box painter reads stroke.width during bounds calculation and throws. Open should reject the malformed box before replacing the current document.
- evidence: read
- severity: medium
- size: function
- cause: generic decode is treated as validation of app-specific data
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

<!-- done: 9 findings, files read: 27 -->
