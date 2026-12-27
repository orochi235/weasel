## Large strokes with vertex-displacing paints are clipped to the undisplaced ribbon
- where: packages/renderer/src/draw/clippedTrim.ts:120 (markAndCover)
- scenario: Register a stroke paint with a vertex stage that shifts the ribbon sideways by 8 px, then apply it to a 4 px wide multi-segment path whose ribbon exceeds the batching cap. The trim program marks the original path, then the paint program draws the shifted geometry against that mark. The shifted portion disappears, even with no trim. The same paint on the ordinary tessellated stroke path draws the shifted ribbon.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts
- size: function
- cause: stencil mark and paint use different vertex transforms
- confidence: sure

## An unrelated preceding draw changes the opacity of a stroke at crossings
- where: packages/renderer/src/draw/clippedTrim.ts:56 (drawClippedTrim)
- scenario: Draw an untrimmed, half-opacity figure-eight polyline with enough segments to put both ribbon meshes between 97 and 1024 vertices. With an empty batch, the shader ribbon marks the crossing and paints it once. Put an unrelated non-overlapping solid rectangle before it and the open batch takes the tessellated ribbon, which blends both crossing segments. The crossing changes from 50% to 75% opacity on a transparent background.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/pathPaint.ts, packages/renderer/src/draw/batch.ts
- size: design
- cause: stencil union and triangle blending selected by batch occupancy
- confidence: sure

## Corner expansion changes the meaning of anchor-based stroke trims
- where: packages/renderer/src/draw/cornersResolved.ts:35 (withCornersResolved)
- scenario: Draw an open four-anchor polygon with its first interior corner rounded and a stroke whose trim ends at `{ anchor: 2 }`. The expansion inserts anchors around authored anchor 1, and the trim still passes index 2 to the stroke renderer. The stroke can end on that first corner instead of reaching authored anchor 2. Fractional trims with `pace: 'anchor'` likewise pace over the generated corner anchors. Building the length table directly from the authored path retains its anchor mapping and resolves both trims in authored numbering.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipWindow.ts, packages/stroke/src/trim/windowPolylines.ts
- size: design
- cause: replacement path drops the source mapping before trim resolution
- confidence: sure

## Files read

packages/renderer/src/draw/alignedRibbon.ts
packages/renderer/src/draw/batch.ts
packages/renderer/src/draw/batchMatrices.ts
packages/renderer/src/draw/batchRun.ts
packages/renderer/src/draw/clip.ts
packages/renderer/src/draw/clippedTrim.ts
packages/renderer/src/draw/closedBitmap.ts
packages/renderer/src/draw/colorGlyphs.ts
packages/renderer/src/draw/cornersResolved.ts

<!-- done: 3 findings, files read: 9 -->
