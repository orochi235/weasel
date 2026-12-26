## A single-page export can download under the page's old name
- where: apps/guide-stoat/src/steps/40-export/exporting.ts:70 (exportBoxes)
- scenario: Start an SVG export of a page containing a picture that still needs to load, then rename that page before export finishes. The exporter retries on the new revision and resolves the page by ID, so the SVG title uses the new name. The filename uses the original PlacedPage and still says the old name.
- evidence: read
- severity: low
- fix: packages/export/src/exportPages.ts, packages/export/src/captureExport.ts
- size: design
- cause: filename comes from the request while output comes from the captured revision
- confidence: sure

## The built-in large document cannot export to PNG on an 8192-pixel drawing buffer
- where: apps/guide-stoat/src/steps/40-export/exporting.ts:22 (OWN_OPTIONS)
- scenario: Open large document and choose File → Export → Page as PNG on a WebGL2 device whose drawing buffer caps each axis at 8192 pixels. The fixed scale of 2 requests a 9632 × 3632 buffer. The raster target throws on the clamped size and Stoat downloads nothing. The page can be rendered in smaller tiles at the advertised scale.
- evidence: read
- severity: medium
- fix: packages/export/src/regionPng.ts
- size: design
- cause: the fixed-scale export requires one full-width drawing buffer
- confidence: sure

## The connector can disappear while there is a gap between the painted box outlines
- where: apps/guide-stoat/src/steps/40-export/link.ts:20 (shareToOutline)
- scenario: Connect two boxes diagonally, with the center line crossing a rounded corner between two adjacent samples of the box painter's eight-segment corner. The analytic circular intersection lies outside the painted polygon. Bring the boxes almost into contact along that line and the circular shares can sum to at least one while the actual polygons still leave a gap. The connector disappears before the painted outlines meet.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/drawBox.ts
- size: function
- cause: connector clips against a circle while the painter draws straight chords
- confidence: sure

## A nonuniform resize can leave a connector endpoint off its box
- where: apps/guide-stoat/src/steps/40-export/link.ts:33 (edgeToward)
- scenario: Connect a box to another box, rotate the first box, then select it together with another box and stretch the selection horizontally. The shared resize writes the skew of the rotated box to RectPose.transform through remapRotatedLeaf. The painter draws the skewed box, but edgeToward only undoes and reapplies rotation. The connector's tip can float outside the box or run into its fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint intersection ignores the pose's affine transform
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

<!-- done: 4 findings, files read: 8 -->
