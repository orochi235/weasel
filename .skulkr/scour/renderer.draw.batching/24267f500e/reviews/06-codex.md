## Sharing an array between stroke colors and widths applies RGBA data as widths at shaped corners
- where: packages/renderer/src/draw/cornersResolved.ts:10 (remapped)
- scenario: Give a four-anchor polygon a rounded corner and use the same `[1, 0, 0, 1]` array for `stroke.vertexWidths` and `stroke.vertexColors`. This supplies four valid widths and one red anchor color, with the documented plain-paint fallback for the other colors. The color remap runs first and the width lookup returns that same four-values-per-anchor array. The tessellator reads its first entries as widths, including missing RGBA entries that fall back to the default width. It should read the four authored widths by source anchor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remap cache omits stride
- confidence: sure

## Shaped corners shift anchor-based stroke trim endpoints
- where: packages/renderer/src/draw/cornersResolved.ts:29 (withCornersResolved)
- scenario: Draw `M0 0 L100 0 L100 100 L200 100` with a radius-20 round corner at anchor 1 and a stroke trimmed to `{ end: { anchor: 2 } }`. Expanding the path inserts a second anchor for corner 1. The stroke gets the expanded path with its original trim index, so it stops at the exit of the first rounded corner instead of at the authored anchor at (100, 100). The direct stroke tessellator and the renderer's marker-head path resolve the trim against the authored-anchor mapping.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/pathPaint.ts
- size: function
- cause: corner expansion drops authored anchor numbering before trim resolution
- confidence: sure

## Stretching an emoji can leave it on a bake too soft for the stretched axis
- where: packages/renderer/src/draw/colorGlyphs.ts:33 (drawColorGlyphs)
- scenario: Draw a color emoji at its base bake size and stretch its group fourfold horizontally while keeping its height. The quad covers four device pixels horizontally per base texel. The geometric mean reports two pixels per texel, so the renderer requests a 2× bake and keeps using it even after baking settles. A 4× bake is supported and would supply the stretched axis with one texel per device pixel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: geometric mean understates the magnified axis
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

