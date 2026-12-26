## A connection drag can commit after its source box has been removed
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:79 (connectAction)
- scenario: Start connecting from a newly drawn box, then undo the box insertion before releasing over another box. The overlay keeps its cached start and releasing can add a link with a missing source ID. If a file load replaces the source with another box of the same ID, the link can instead refer to that replacement. The drag should stop drawing and decline the commit once the original source leaves the scene.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/connect.test.ts
- size: function
- cause: source incarnation is unchecked
- confidence: sure

## A connection starts from a stale center when its source moves mid-drag
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:48 (connectAction)
- scenario: Move a box, start a connection from it, then undo that move while the connection is active. The source still exists, but the overlay, Shift rays, and committed link all start at the box's pre-undo center. The connection should start from the box's current center, as the guide describes for a source that moves during the drag.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/connect.test.ts
- size: function
- cause: source center captured once
- confidence: sure

## Sidebar fitting leaves one pixel less canvas than promised
- where: apps/guide-stoat/src/steps/20-schemas/sideFit.ts:34 (useSideFit)
- scenario: Open Stoat in a frame whose measured body is 600 CSS pixels wide and press End on Resize panels. The fit allows a 436-pixel sidebar by treating the seam as 4 pixels wide. ResizeHandle's 4-pixel content width and 1-pixel left border occupy 5 pixels in Stoat, leaving a 159-pixel canvas. The same error keeps the panels beside the canvas for one extra pixel at the stacking threshold.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ResizeHandle/ResizeHandle.module.css, apps/guide-stoat/src/steps/20-schemas/Stoat.layout.browser.test.tsx
- size: line
- cause: seam border omitted from width calculation
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/connect.ts
apps/guide-stoat/src/steps/20-schemas/drawBox.ts
apps/guide-stoat/src/steps/20-schemas/prefs.ts
apps/guide-stoat/src/steps/20-schemas/preset.ts
apps/guide-stoat/src/steps/20-schemas/sideFit.ts

<!-- done: 3 findings, files read: 5 -->
