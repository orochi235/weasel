## A connect drag can commit a link from a source that has moved or disappeared
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:85 (connectAction)
- scenario: Start a connection in one canvas, then move or delete the source through the shared scene before releasing on a second box. The action still paints from the old center and commits a link from that position, even when its source ID no longer exists. The line should follow the source and a missing source should abort the connection.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/connect.test.ts
- size: function
- cause: captured source center never refreshed
- confidence: sure

## A Shift-constrained preview can turn into an off-angle link on release
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:83 (connectAction)
- scenario: With snapping off, hold Shift and drag from a source center at (100, 80) to a target centered at (280, 100). The horizontal constrained line lands inside the target. Release changes its end to (280, 100), committing a line at about 6 degrees despite the 15-degree constraint. Target acceptance should agree with the geometry committed.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/connect.test.ts
- size: function
- cause: drop tests the constrained point but commits the unconstrained center
- confidence: sure

## Sidebar fitting leaves the canvas one pixel below its minimum
- where: apps/guide-stoat/src/steps/20-schemas/sideFit.ts:34 (useSideFit)
- scenario: In the standalone Stoat page, press End on the splitter with a measured body width of 600 CSS pixels. The sidebar gets 436 pixels, and the splitter's 4-pixel content width plus its 1-pixel border leave 159 pixels for the canvas. The same miscount keeps the panels beside the canvas at the stacking boundary when they should go below it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ResizeHandle/ResizeHandle.module.css, apps/guide-stoat/src/steps/20-schemas/Stoat.layout.browser.test.tsx
- size: line
- cause: splitter border omitted from the layout budget
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/connect.ts
apps/guide-stoat/src/steps/20-schemas/drawBox.ts
apps/guide-stoat/src/steps/20-schemas/prefs.ts
apps/guide-stoat/src/steps/20-schemas/preset.ts
apps/guide-stoat/src/steps/20-schemas/sideFit.ts

<!-- done: 3 findings, files read: 5 -->

