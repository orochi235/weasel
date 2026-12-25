## Add chart inserts content into a locked page
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:72 (useCommands)
- scenario: Lock the displayed page in Paint order and choose Add chart. The command's enablement checks only that a page is available, and addChart inserts directly under that page. The command should respect the page's lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/chart.ts
- size: function
- cause: insertion bypasses the page's edit gates
- confidence: sure

## Actual Size jumps away from the current page
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:86 (useCommands)
- scenario: Visit page two and choose 100%. Assigning HOME_VIEW resets the translation to the document origin as well as setting the scale, moving the canvas away from the area being inspected. The scale change should preserve the world point under the viewport center, as Zoom In and Zoom Out do.
- evidence: read
- severity: medium
- size: line
- cause: full view reset for a scale command
- confidence: sure

## A pending Open can overwrite a newer document
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:44 (useCommands)
- scenario: Choose a large saved Stoat JSON file and run New while its asynchronous file read is still pending. New replaces the scene, then the older Open loads into that same scene and replaces the new document. A later document replacement should supersede the pending Open.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/file.ts
- size: function
- cause: asynchronous load has no supersession check before mutating the scene
- confidence: sure

## Drawing a box inside an entered group inserts it outside the group
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw a new box inside it. Stoat's box dep supplies only a point to insertSite, so the box becomes a child of the page. Moving the group leaves the newly drawn box behind. Insert placement should honor the entered group and express the pose in that group's frame.
- evidence: read
- severity: medium
- size: function
- cause: custom insert drops the entered container
- confidence: sure

## Hidden boxes still attract connection drags
- where: apps/guide-stoat/src/steps/46-chart/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide one of the opening boxes in Paint order and drag a connection from a visible box near the hidden box's former center. The source still offers the hidden box's world center, pulling the preview away from the pointer even though the hidden box cannot be picked as a target.
- evidence: read
- severity: medium
- size: line
- cause: paint-order traversal includes hidden nodes and the snap source does not filter them
- confidence: sure

## Files read

apps/guide-stoat/src/steps/46-chart/ActionButton.tsx
apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx
apps/guide-stoat/src/steps/46-chart/CommandDialogs.tsx
apps/guide-stoat/src/steps/46-chart/DispatchLog.tsx
apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx
apps/guide-stoat/src/steps/46-chart/GridField.tsx
apps/guide-stoat/src/steps/46-chart/HistoryPanel.tsx
apps/guide-stoat/src/steps/46-chart/Inspector.css
apps/guide-stoat/src/steps/46-chart/Inspector.tsx
apps/guide-stoat/src/steps/46-chart/Panels.tsx
apps/guide-stoat/src/steps/46-chart/SelectionList.tsx
apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx
apps/guide-stoat/src/steps/46-chart/Stoat.css
apps/guide-stoat/src/steps/46-chart/Stoat.tsx
apps/guide-stoat/src/steps/46-chart/StylePanel.tsx
apps/guide-stoat/src/steps/46-chart/TreePanel.tsx
apps/guide-stoat/src/steps/46-chart/arrange.ts
apps/guide-stoat/src/steps/46-chart/centers.ts
apps/guide-stoat/src/steps/46-chart/chart.ts
apps/guide-stoat/src/steps/46-chart/clipboard.ts
apps/guide-stoat/src/steps/46-chart/commands.ts

<!-- done: 5 findings, files read: 21 -->
