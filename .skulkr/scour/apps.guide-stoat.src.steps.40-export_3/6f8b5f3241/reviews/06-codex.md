## A page renamed during export downloads under its old name
- where: apps/guide-stoat/src/steps/40-export/exporting.ts:70 (exportBoxes)
- scenario: Start Page as SVG on a page with a font or image still loading, then rename the page while export warms its resources. The capture retries on the new revision and writes the new page name into the SVG title, but the download name still uses the old PlacedPage passed to exportBoxes. Both names should come from the captured revision.
- evidence: read
- severity: low
- fix: packages/export/src/exportPages.ts, packages/export/src/captureExport.ts
- size: design
- cause: filename uses the request's page snapshot
- confidence: sure

## Exporting a built-in large page as PNG fails on smaller WebGL drawing buffers
- where: apps/guide-stoat/src/steps/40-export/exporting.ts:24 (OWN_OPTIONS)
- scenario: Choose Open large document and export the visible page as PNG on a device whose WebGL drawing buffer is capped at 8,192 pixels per side. The built-in page is 4,816 × 1,816 world units and the fixed 2× scale requests a single 9,632 × 3,632 drawing buffer. The raster target throws when the buffer comes back smaller, so the command produces no PNG. The app offers no smaller scale or tiled path for this document.
- evidence: read
- severity: medium
- fix: packages/export/src/regionPng.ts if preserving 2× through tiling
- size: design
- cause: fixed raster scale exceeds the single-buffer limit
- confidence: sure

## Links miss the box outline after a nonuniform resize skews a connected box
- where: apps/guide-stoat/src/steps/40-export/link.ts:35 (edgeToward)
- scenario: Connect two boxes, rotate one of them, then select both and resize the selection along one axis. The shared resize stores the rotated box's residual skew in RectPose.transform. Its painter draws the skewed outline, but edgeToward only unrotates the center-to-center ray when finding the intersection. The arrow can stop short of the box or end inside it, and the same wrong intersection determines whether there is room to draw the link.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline intersection ignores the pose's linear transform
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/exporting.ts
apps/guide-stoat/src/steps/40-export/large.ts
apps/guide-stoat/src/steps/40-export/link.ts
apps/guide-stoat/src/steps/40-export/menus.ts
apps/guide-stoat/src/steps/40-export/overview.ts
apps/guide-stoat/src/steps/40-export/prefs.ts
apps/guide-stoat/src/steps/40-export/preset.ts
apps/guide-stoat/src/steps/40-export/toolbars.tsx

<!-- done: 3 findings, files read: 8 -->
