## Large trimmed strokes can lose multisample coverage at the join to the end geometry
- where: packages/renderer/src/draw/clippedTrim.ts:57 (drawClippedTrim)
- scenario: Render a large, butt-capped stroke whose last visible segment runs horizontally, with a fractional cut and a multisampled target at DPR 0.25. With an identity model and a cut at device x = 10.65, the replacement end geometry starts at x = 10.15 and the ribbon shader cuts at x = 10.40. A pixel-center evaluation at x = 10.50 discards the whole ribbon fragment, while an MSAA sample at x = 10.125 is also outside the end geometry. That sample lies inside the intended stroke and should remain covered.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/clippedTrim.ts
- size: function
- cause: seam length measures CSS pixels where the shader cut needs device pixels
- confidence: sure

## Rounded paths can use their RGBA remap as the stroke width array
- where: packages/renderer/src/draw/cornersResolved.ts:12 (remapped)
- scenario: For a four-anchor rounded polygon, reuse a number array such as [0.25, 0.5, 0.75, 1] as both stroke vertexWidths and stroke vertexColors. This specifies four widths and one RGBA tuple, with the documented plain-paint fallback at the other anchors. The stride-4 remap is cached first. The stride-1 lookup then returns that same array, so expanded anchor widths read consecutive RGBA channels rather than the width of their source anchor.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/cornersResolved.ts
- size: function
- cause: remap cache key omits stride
- confidence: sure

## A translucent stroke changes at self-crossings when an unrelated draw opens a batch
- where: packages/renderer/src/draw/clippedTrim.ts:56 (drawClippedTrim)
- scenario: Draw a half-opacity solid figure-eight stroke with enough segments that the cached ribbon has between 97 and 1024 vertices. With no batch open, the stencil cover in markAndCover paints the crossing once, giving alpha 0.5 on a transparent target. Prepend a remote solid rectangle and canBatchMesh uses its larger open-run cap. The fallback draws the separately tessellated segments with normal source-over blending, so both arms paint the crossing and the alpha is 0.75. The remote rectangle should have no effect on the stroke's pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/pathPaint.ts
- size: design
- cause: batch eligibility selects between different overlap compositing rules
- confidence: sure

## Stretched emoji can keep the base bitmap while its texels are strongly magnified
- where: packages/renderer/src/draw/colorGlyphs.ts:33 (drawColorGlyphs)
- scenario: Draw a color glyph at its nominal bake size in a group scaled by 4 horizontally and 0.25 vertically at DPR 1. modelScale returns 1, so sharperColorGlyph never requests a higher-resolution bitmap. Each base texel covers four device pixels along the horizontal axis. The horizontal magnification should trigger a sharper bake while layout stays the same.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/colorGlyphs.ts
- size: function
- cause: geometric-mean scale hides magnification on one axis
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

<!-- done: 4 findings, files read: 9 -->
