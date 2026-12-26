## The built-in large document cannot export to PNG on common GPU configurations
- where: apps/guide-stoat/src/steps/40-export/exporting.ts:24 (OWN_OPTIONS, used by exportBoxes)
- scenario: Open large document, then choose File → Export → Page as PNG on a device with an 8192-pixel drawing-buffer width limit. The generated page is 4,816 × 1,816, so the fixed 2× scale requests a 9,632 × 3,632 buffer. The raster target rejects the export and the UI offers no smaller scale. The generated document should be exportable on that device.
- evidence: read
- severity: medium
- fix: packages/export/src/regionPng.ts if preserving 2× via tiled rendering
- size: design
- cause: fixed raster scale with a single drawing buffer
- confidence: sure

## Connector endpoints ignore the transform of a box
- where: apps/guide-stoat/src/steps/40-export/link.ts:34 (edgeToward)
- scenario: A linked box has the affine pose covered by the Chapter 36 link test: x=0, width=100, and transform [2, 0, 0, 1]. For a target directly to the right, the connector starts at x=100, inside the drawn box, instead of at x=150. The same missed transform can draw a connector through two boxes whose drawn outlines overlap.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: rotation-only outline calculation for an affine pose
- confidence: sure

## A flat box loses its link when the other box is aligned with it
- where: apps/guide-stoat/src/steps/40-export/link.ts:17 (shareToOutline)
- scenario: Resize a linked 100-wide box to zero height at y=50 and keep the other box's center at y=50, as in the Chapter 36 flat-box regression test. The zero-height axis divides 0 by 0 and the resulting NaN suppresses the link. Moving the other box a unit off the line brings it back. The horizontal ray should leave at the flat box's end.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: division on an axis the ray does not travel along
- confidence: sure

## A selected connector jumps to its parent's origin when the boxes overlap
- where: apps/guide-stoat/src/steps/40-export/link.ts:62 (linkPose)
- scenario: Move two linked boxes away from the page origin until they overlap, then use Edit → Select All with both boxes and their link reachable on the page. Select All includes the link even while it draws no path. Its stored zero pose at the parent origin can pull the selection frame out to that origin. With both boxes still present, the collapsed link pose should stay between them, as in Chapter 36.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: missing overlap pose distinct from missing endpoint
- confidence: sure

## A PNG can download under the name of an earlier page revision
- where: apps/guide-stoat/src/steps/40-export/exporting.ts:70 (exportBoxes)
- scenario: Start a PNG export of a page named Draft, then rename it to Final while the export is waiting for an image to load. The export retries with the current revision and resolves the page by id, but the download still uses the original PlacedPage and is named stoat - Draft.png. The filename should use the name of the page revision the PNG draws.
- evidence: read
- severity: low
- fix: packages/export/src/exportPages.ts, packages/export/src/captureExport.ts if returning captured page metadata through the export API
- size: design
- cause: filename reads the original page while the exporter resolves the captured page by id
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

<!-- done: 5 findings, files read: 8 -->
