## Scratch-painted glyphs restart fragment-coordinate patterns at each text run
- where: packages/renderer/src/draw/scratchPass.ts:70 (renderPaintToScratch)
- scenario: Register a paint whose fragment shader uses gl_FragCoord.x to draw alternating screen-space bands. Draw a path and small glyphs in adjacent regions using that paint. The glyph shader samples paint generated in a viewport starting at scratch x=0, so its bands restart at the text bounds while the path's bands follow the framebuffer. Moving the text by one device pixel exposes the phase mismatch.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/text.ts, packages/renderer/src/paintKinds.ts
- size: design
- cause: scratch pass changes the fragment coordinate origin
- confidence: sure

## Pattern raster size uses the horizontal pixel ratio for both axes
- where: packages/renderer/src/draw/patternBatch.ts:81 (noteTileDrawnAt)
- scenario: A fractional CSS canvas size rounds its backing dimensions independently, yielding different horizontal and vertical scales. An axis-aligned image pattern reports its height using the horizontal scale, and a rotated tile reports both edge lengths with the wrong weighting. Its owner consequently chooses a raster size from dimensions different from the rendered tile.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: scalar device scale applied to two-dimensional edge vectors
- confidence: sure

## Automatic mipmap detection misses minification under shear
- where: packages/renderer/src/draw/image.ts:24 (minifiedLimits)
- scenario: Draw a whole bitmap at its natural dimensions under a group transform x'=x+4y, y'=y. Both transformed basis vectors have length at least one, so auto mode skips mipmaps. Moving one device pixel along y nevertheless moves four texels along source x, so fine vertical stripes can alias under a transform that qualifies by its actual screen-to-texture footprint.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: forward axis lengths used in place of inverse sampling derivatives
- confidence: sure

## Automatic mipmap detection ignores the extent of an oversized source window
- where: packages/renderer/src/draw/image.ts:46 (drawImage)
- scenario: Render a 512×512 bitmap into a 512×512 quad with source { x: 0, y: 0, width: 2048, height: 512 }. The supported out-of-range source clamps beyond the image, and the actual picture occupies only the first 128 pixels horizontally. The whole-image test allows mipmaps, but the minification test counts 512 source units across the quad instead of 2048, so an unmipped image aliases in auto mode.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: bitmap dimensions substituted for the source sampling span
- confidence: sure

## A closed bitmap can still reach the pattern texture uploader
- where: packages/renderer/src/draw/patternBatch.ts:45 (patternBatchPaint)
- scenario: Name a runtime ImageBitmap with bitmapSrc, use that name for an image pattern, and close the bitmap while keeping the name and bitmap object alive. The weak name still resolves. A pattern first drawn after closure submits a 0×0 closed bitmap for upload, and a previously uploaded one can keep drawing old pixels. An ordinary image command skips that same closed bitmap.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/patterns/resolveImage.ts
- size: function
- cause: weak texture resolution accepts closed bitmaps
- confidence: sure

## Retained patterns keep drawing pixels after their runtime bitmap closes
- where: packages/renderer/src/draw/retained.ts:108 (drawRetainedGroup)
- scenario: Draw a retained group containing a pattern backed by a runtime bitmapSrc, close the bitmap directly, and render the same commands. The pattern never records its source in retainedBitmaps and closing the object leaves registry versions alone. RetainedSurfaces.lookup keeps the old pixels without checking the closed source, unlike its handling of the same bitmap in an image command.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/patternBatch.ts, packages/renderer/src/draw/paintBind.ts, packages/renderer/src/retain/RetainedSurfaces.ts
- size: function
- cause: retained bitmap dependency tracking covers image quads only
- confidence: sure

## Retention allows raw fragment coordinates in registered path paints
- where: packages/renderer/src/draw/retained.ts:62 (drawRetainedGroup)
- scenario: Draw a path with a registered paint that produces bands using gl_FragCoord in a retained group offset from the canvas origin. The raw-fragment guard only visits shader commands. The path paint therefore runs in scratch coordinates rather than canvas coordinates, shifting the bands and restarting their phase at tile boundaries for a large surface.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/paintKinds.ts
- size: design
- cause: raw fragment guard omits paint-kind shaders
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

<!-- done: 7 findings, files read: 10 -->
