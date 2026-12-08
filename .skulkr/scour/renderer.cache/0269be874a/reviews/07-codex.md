## Disposing a mesh cache retains resource records for live meshes
- where: packages/renderer/src/cache/GLMeshCache.ts:155 (dispose)
- scenario: Keep the renderer and its scene meshes alive after disposing the renderer. The finalization registry still holds each mesh's geometry and buffer wrappers even though dispose deletes the GPU resources and clears the cache. Reusing a disposed cache and repeating the upload/dispose cycle with the same live mesh retains another set each time. Disposal should drop the registrations too.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: live finalization registrations survive disposal
- confidence: sure

## Abandoning an image cache retains texture records for live image sources
- where: packages/renderer/src/cache/GLImageCache.ts:151 (abandon)
- scenario: Lose the renderer's context and keep its canvas mounted while waiting for a restore that never arrives. Shared image sources can outlive the context, so their registry entries retain the old texture wrappers even though abandon clears the cache's indexes. Dispose follows the same path after deleting textures. Both should drop the registry's holdings.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: live finalization registrations survive teardown
- confidence: sure

## Updating a registered HTML image in place leaves its old pixels on screen
- where: packages/renderer/src/cache/GLTextureCache.ts:111 (rewrites)
- scenario: Register a loaded HTMLImageElement, render it, assign a different src to that element, wait for it to load, and render the same handle again. The cache keeps the original GPU pixels and dimensions because the source object and premultiplication mode compare equal. The handle still refers to the same image element, which now supplies the new image.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: source identity stands in for pixel identity
- confidence: sure

## Glyph patch writes bypass the cache's page collision guard
- where: packages/renderer/src/cache/GLTextureCache.ts:167 (subImageR8), packages/renderer/src/cache/GLTextureCache.ts:184 (subImageRGBA)
- scenario: Draw a registered RGBA texture under the ID of a dynamic glyph page before the page is first drawn. PageSet.sync sees the ID in has() and issues subimage writes, bypassing claimPage and its first-owner rule. A color glyph patch within the image's dimensions overwrites the registered texture and regenerates its mipmaps. Field patches instead supply one byte per texel to a four-byte texture upload. The collision should leave the original image untouched.
- evidence: read
- severity: low
- fix: packages/font/src/dynamic/dynamicPages.ts, packages/font/src/textureSink.ts
- size: design
- cause: shared IDs with unguarded subimage writes
- confidence: sure

## Aligning a screen-width glyph stroke moves its absolute trim endpoints
- where: packages/renderer/src/cache/outlineStrokeMeshCache.ts:85 (outlineStrokeMesh)
- scenario: Apply a screen-pixel stroke with an absolute length trim to an outlined glyph under a nonuniform transform. The centered branch resolves the trim against the authored glyph path before working in the metric. The inner and outer branches pass the trim to strokeToPath, which transforms the glyph into the metric before measuring it. On a horizontal edge stretched 2× in the metric, the same absolute trim distance reaches only half as far along the glyph when alignment changes.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: design
- cause: trim lengths measured after the coordinate change
- confidence: sure

## Aligning a screen-width glyph stroke rescales its world-space vertex widths
- where: packages/renderer/src/cache/outlineStrokeMeshCache.ts:85 (outlineStrokeMesh)
- scenario: Give a glyph a screen-pixel base stroke and an explicit world-space vertex width on a horizontal edge under a 4× horizontal stretch. The centered branch converts the vertex width into the ribbon metric so it renders at the authored world width. The aligned branch transforms the glyph first and reads the unchanged widths as metric units. After mapping back, the one-sided width on that edge is twice the authored width.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: design
- cause: world vertex widths interpreted as metric widths
- confidence: sure

## Changing shapers can leave stale glyph outline meshes
- where: packages/renderer/src/cache/outlineMeshCache.ts:35 (outlineMesh), packages/renderer/src/cache/outlineStrokeMeshCache.ts:65 (outlineStrokeMesh)
- scenario: Render an outlined word with one shaper, then replace the shaper with registerShaper(..., { replace: true }). If both engines return the same glyph IDs and placements but produce different outline paths through glyphD, the second layout supplies new d strings under the same glyph keys. The renderer reuses both old tessellations because the font face generation did not change. Draws should reflect the current outline geometry.
- evidence: read
- severity: low
- fix: packages/text/src/layout/paintRuns.ts
- size: design
- cause: glyph key omits outline producer identity
- confidence: sure

## The ramp cache conflates distinct stops provided by getters
- where: packages/renderer/src/cache/GradientRampAtlas.ts:69 (rampKey)
- scenario: Supply gradient stops as class instances with offset and color getters backed by private fields. A black-to-white list and a red-to-blue list with the same number of instances both serialize as arrays of empty objects. The baker reads the getters correctly on the first upload, but the second upload reuses the first gradient's row. Keys should reflect the same stop fields the baker reads.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: serialized properties differ from sampled properties
- confidence: sure

## Files read

packages/renderer/src/cache/GLImageCache.ts
packages/renderer/src/cache/GLMeshCache.ts
packages/renderer/src/cache/GLTextureCache.ts
packages/renderer/src/cache/GradientRampAtlas.ts
packages/renderer/src/cache/cache.ts
packages/renderer/src/cache/markerCommandCache.ts
packages/renderer/src/cache/outlineMeshCache.ts
packages/renderer/src/cache/outlineStrokeMeshCache.ts
packages/renderer/src/cache/strokeMeshCache.ts
packages/renderer/src/cache/uploadPremultiplied.ts
packages/renderer/src/cache/whiteTexture.ts

<!-- done: 8 findings, files read: 11 -->
