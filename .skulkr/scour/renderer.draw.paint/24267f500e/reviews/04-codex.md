## Runtime bitmap patterns can keep drawing a closed bitmap from a retained surface
- where: packages/renderer/src/draw/patternBatch.ts:95 (stagePattern), packages/renderer/src/draw/paintBind.ts:118 (bindPattern)
- scenario: Draw a retained group with a texture paint resolved from an application-owned bitmapSrc, then close that bitmap while reusing the group commands. The weak texture lookup bypasses registry versioning, and neither pattern path adds the bitmap to retainedBitmaps. RetainedSurfaces.lookup therefore keeps the copied pixels. The surface should invalidate on closure as it does for a directly drawn image.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/uploadTexture.ts
- size: function
- cause: weak pattern sources omitted from retained bitmap dependencies
- confidence: sure

## Pattern raster sizing uses horizontal device scale for both axes
- where: packages/renderer/src/draw/patternBatch.ts:78 (noteTileDrawnAt)
- scenario: Draw an SVG image pattern into a buffer whose device-to-CSS ratios differ across axes. With an unrotated tile and a taller vertical device scale, the raster request reports the horizontal scale for its height and can leave the tile undersampled. For rotated tiles each inverse-basis component needs the device scale of its own screen axis before measuring its length.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scalar device ratio applied to two-dimensional device footprint
- confidence: sure

## A live pattern draw can upload a bitmap after its owner closes it
- where: packages/renderer/src/draw/patternBatch.ts:98 (stagePattern), packages/renderer/src/draw/paintBind.ts:116 (bindPattern)
- scenario: Draw a runtime bitmap pattern on a fresh renderer after the bitmap's owner has closed it but still holds the bitmap object. The minted name continues to resolve that object. Both the staged path and the direct bind attempt to upload a zero-sized bitmap and can throw. The same closed bitmap passed to drawImage is skipped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no closed-bitmap guard on weak pattern lookup
- confidence: sure

## Retaining a group changes framebuffer-coordinate paints inside its paths
- where: packages/renderer/src/draw/retained.ts:62 (drawRetainedGroup)
- scenario: Register a path paint whose fragment program makes stripes from gl_FragCoord.x and draw the same painted path with and without retain on its enclosing group. The check that declines retention for raw fragment coordinates examines shader commands only. A retained path at a nonzero buffer offset therefore paints stripes whose phase is relative to the scratch tile. The retained group should preserve the ordinary draw's phase or decline retention.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: design
- cause: raw fragment coordinate check omits paint-bound programs
- confidence: sure

## Atlas text restarts raw framebuffer-coordinate paints at the glyph bounds
- where: packages/renderer/src/draw/scratchPass.ts:68 (renderPaintToScratch)
- scenario: Use a registered paint whose fragment shader makes stripes from gl_FragCoord.x on text away from the canvas origin. Outline text draws under the canvas viewport, while atlas text renders the paint into a scratch viewport starting at zero. Crossing the outline threshold or moving the glyph bounds changes the stripe phase. The same paint should stay aligned across both tiers.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/text.ts
- size: design
- cause: scratch viewport changes the paint program's fragment coordinates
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
