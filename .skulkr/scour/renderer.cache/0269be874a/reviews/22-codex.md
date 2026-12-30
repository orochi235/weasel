## An undeclared marker's shape stays frozen as its stroke trim changes
- where: packages/renderer/src/cache/markerCommandCache.ts:121 (cachedMarkerHeads)
- scenario: In a renderer client reusing a path command, register a marker without a reads declaration whose path scales its geometry by stroke.trim.end. Render the command with trim.end = 0.5, assign trim.end = 0.75 on the same command stroke, and render again. The trim key refreshes the head's transform, but its cached geometry stays at the first size. Building the head afresh with the same current stroke produces the new size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trim invalidates placement alone even when the marker can read it
- confidence: likely

## Linear sampling smears hard gradient stops across a visible band
- where: packages/renderer/src/cache/GradientRampAtlas.ts:189 (resize)
- scenario: Fill a 2,000-pixel rectangle with red through offset 0.5 and blue from a second stop at offset 0.5. The ramp puts red and blue in texels 127 and 128. At the authored break the shader samples halfway between them and shows purple, with mixed colors across roughly eight pixels. The duplicate offsets specify a hard edge. The existing hard-edge test checks the bytes of those texels without sampling between them.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/gradFill.ts, packages/renderer/src/shaders/batchFill.ts, packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts, packages/renderer/src/gpu/webgpu/wgsl/batchFill.ts
- size: design
- cause: a linearly sampled uniform ramp strip does not encode discontinuities
- confidence: sure

## A failed image reload keeps the previous pattern pixels but loses their tile dimensions
- where: packages/renderer/src/cache/GLTextureCache.ts:112 (uploadRegistered)
- scenario: Register a loaded 64×32 HTMLImageElement and draw it as a texture pattern with no explicit tile extent. Change that same element's src to a URL that fails. On the next draw the cache deliberately keeps the last decoded texture, but the pattern caller still derives its implicit extent from the now-failed element. With naturalWidth and naturalHeight both zero, tileExtent falls back to 1×1 and squeezes the old 64×32 texture into each one-unit tile. The preserved picture should also keep the extent it had when uploaded.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/patternBatch.ts, packages/renderer/src/draw/paintBind.ts
- size: design
- cause: fallback preserves uploaded pixels without exposing their dimensions to pattern layout
- confidence: sure

## A hidden image pattern keeps its superseded large GPU raster
- where: packages/renderer/src/cache/GLTextureCache.ts:148 (sweep)
- scenario: Draw an SVG as a large image pattern, then hide that pattern and continue drawing the same SVG as a small image. When the image cache shrinks the raster, resolveImage re-registers the smaller bitmap under the same live pattern id and the old bitmap is closed. Subsequent sweeps keep the old GPU copy because the id still exists. If the pattern stays hidden, its large allocation survives until the id is removed or the renderer is disposed, despite the original bitmap having been retired.
- evidence: read
- severity: low
- fix: packages/renderer/src/textures/registerTexture.ts
- size: function
- cause: registry sweep compares id membership without checking the uploaded source
- confidence: sure

## Files read

packages/renderer/src/cache/GLImageCache.ts
packages/renderer/src/cache/GLMeshCache.ts
packages/renderer/src/cache/GLTextureCache.ts
packages/renderer/src/cache/GradientRampAtlas.ts
packages/renderer/src/cache/cache.ts
packages/renderer/src/cache/createMippedTexture.ts
packages/renderer/src/cache/markerCommandCache.ts
packages/renderer/src/cache/outlineGeneration.ts
packages/renderer/src/cache/outlineMeshCache.ts
packages/renderer/src/cache/outlineStrokeMeshCache.ts
packages/renderer/src/cache/strokeMeshCache.ts
packages/renderer/src/cache/uploadPremultiplied.ts
packages/renderer/src/cache/whiteTexture.ts

<!-- done: 4 findings, files read: 13 -->
