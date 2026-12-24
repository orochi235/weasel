## Reloading a registered image at the same URL leaves its old pixels on the GPU
- where: packages/renderer/src/cache/GLTextureCache.ts:121 (rewrites)
- scenario: Register a loaded HTMLImageElement displaying a server-generated preview. Reload the same URL into the same element after the server changes the preview, with the dimensions unchanged. The handle keeps sampling the original preview because the element identity, currentSrc and dimensions all match even after the new load completes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: URL and dimensions stand in for decoded image revision
- confidence: sure

## Replacement prediction reports writes that glyph-page collision handling refuses
- where: packages/renderer/src/cache/GLTextureCache.ts:117 (replaces)
- scenario: When a registered pattern and a glyph page share an id and the glyph page owns it first, the pattern batch asks replaces about the existing texture. It gets true on every draw and can flush queued work unnecessarily even though uploadRegistered always refuses to write the page.
- evidence: read
- severity: low
- fix:
- size: line
- cause: replacement predicate omits the page ownership check
- confidence: sure

## An undeclared marker can retain its old shape as resolved dash lengths change
- where: packages/renderer/src/cache/markerCommandCache.ts:106 (cachedMarkerHeads)
- scenario: Register a custom marker whose path uses the first dash length to position a feature and omit reads. Draw a dashed path with a pixel-width stroke and zoom slightly within one width quantization step. resolveStrokeLengths passes new dash lengths at the exact scale, while the resolved width, source stroke identity and cache key stay the same. The cached head keeps the old feature position although the uncached marker path sees the new dash length.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved stroke identity stands in for all resolved stroke fields
- confidence: sure

## A narrow hard-stop gradient band can disappear entirely
- where: packages/renderer/src/cache/GradientRampAtlas.ts:56 (buildGradientRamp)
- scenario: Draw a 2,000-pixel-wide gradient with a contrasting stripe between duplicate stops at 0.500 and 0.501. The stripe should span two screen pixels, but neither endpoint of the ramp sampling interval from 127/255 to 128/255 falls inside the stripe. Every stored texel has the background color and the shader cannot draw the stripe at any zoom.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/gradient.ts, packages/renderer/src/draw/batch.ts
- size: design
- cause: uniform ramp samples discard features between sample positions
- confidence: sure

## A failed image upload marks the source as drawn
- where: packages/renderer/src/cache/GLImageCache.ts:178 (upload)
- scenario: Draw an image whose first texture allocation fails when WebGL createTexture returns null. The upload throws with no texture, but the image budget still treats the bitmap as drawn in this renderer's latest frame. If the renderer stops drawing after the error, later budget passes can keep that bitmap resident indefinitely even though it never reached the canvas.
- evidence: read
- severity: low
- fix:
- size: line
- cause: latest-frame bookkeeping precedes successful upload
- confidence: sure

## Files read

packages/renderer/src/cache/GLImageCache.ts
packages/renderer/src/cache/GLMeshCache.ts
packages/renderer/src/cache/GLTextureCache.ts
packages/renderer/src/cache/GradientRampAtlas.ts
packages/renderer/src/cache/cache.ts
packages/renderer/src/cache/markerCommandCache.ts
packages/renderer/src/cache/outlineGeneration.ts
packages/renderer/src/cache/outlineMeshCache.ts
packages/renderer/src/cache/outlineStrokeMeshCache.ts
packages/renderer/src/cache/strokeMeshCache.ts
packages/renderer/src/cache/uploadPremultiplied.ts
packages/renderer/src/cache/whiteTexture.ts

<!-- done: 5 findings, files read: 12 -->
