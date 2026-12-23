## An out-of-bounds full-image source understates minification
- where: packages/renderer/src/draw/image.ts:46 (drawImage)
- scenario: Draw a 256-pixel-wide bitmap into 200 device pixels with source x = -128 and width = 512 and automatic mipmaps. The source covers the whole bitmap, but its in-bounds pixels occupy only 100 device pixels. The code tests 256 texels over 200 pixels and skips mipmaps, even though the sampled region exceeds the two-texels-per-pixel threshold.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minification measures the bitmap extent instead of the sampled span
- confidence: sure

## A retained runtime bitmap pattern keeps showing pixels after its bitmap closes
- where: packages/renderer/src/draw/patternBatch.ts:99 (stagePattern)
- scenario: Render a retained group filled with an image pattern whose source is a bitmapSrc name. Close the bitmap while keeping the commands. The retained draw never records the bitmap, and closing it does not change the name generation, so RetainedSurfaces keeps reusing pixels from a source whose contents are gone. The standalone pattern binder also omits the dependency.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/draw/uploadTexture.ts
- size: function
- cause: weak texture uploads bypass retained bitmap tracking
- confidence: sure

## A closed runtime bitmap can reach a pattern texture upload
- where: packages/renderer/src/draw/patternBatch.ts:99 (stagePattern)
- scenario: Give an image pattern a bitmapSrc name, close the bitmap before its first draw on a renderer, and render a filled rectangle. The owner still resolves the name to the closed bitmap and the rectangle attempts to upload it, which can throw. Image commands skip closed bitmaps. The standalone pattern path has the same missing check.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/patterns/resolveImage.ts
- size: line
- cause: weak texture resolution accepts a closed bitmap
- confidence: sure

## Retained path fills can restart a registered paint's screen pattern at each tile
- where: packages/renderer/src/draw/retained.ts:62 (drawRetainedGroup)
- scenario: Register a GLSL paint kind with screenAnchored enabled and compute one color from gl_FragCoord.x modulo seven. Fill a large path inside a retained group. The raw fragment-coordinate check only examines shader commands, so the fill runs in the retained tiles and the stripe phase depends on tile origin. The documented screen-anchored paint should agree with the same path drawn directly.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: function
- cause: retained eligibility ignores path paint shaders
- confidence: sure

## Atlas glyphs shift the phase of a registered paint that reads fragment coordinates
- where: packages/renderer/src/draw/scratchPass.ts:68 (renderPaintToScratch)
- scenario: Use a registered GLSL screen-anchored paint whose gl_FragCoord.x produces seven-pixel stripes. Draw text away from the left edge in the atlas tier. Scratch rendering starts at x = 0 and masks the resulting stripes onto the glyphs, so the stripes follow the scratch region's left edge. The same paint on a path or on outline text uses the drawing buffer's x coordinate.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/text.ts
- size: function
- cause: scratch viewport changes the documented paint coordinate
- confidence: sure

## Files read

packages/renderer/src/draw/image.ts
packages/renderer/src/draw/mesh.ts
packages/renderer/src/draw/modelScale.ts
packages/renderer/src/draw/paintBind.ts
packages/renderer/src/draw/pathPaint.ts
packages/renderer/src/draw/patternBatch.ts
packages/renderer/src/draw/quad.ts
packages/renderer/src/draw/retained.ts
packages/renderer/src/draw/scratchPass.ts
packages/renderer/src/draw/stencil.ts

<!-- done: 5 findings, files read: 10 -->
