## A reused image cache misses draws that only use registered textures
- where: packages/renderer/src/cache/GLImageCache.ts:134 (noteDrawn)
- scenario: Dispose the refillable cache, begin another frame, and draw a registry-backed texture through GLTextureCache's draw callback without any direct image upload. noteDrawn records the bitmap but the cache stays out of the live set, so imageSourceInLatestFrame returns false and the image budget can evict a bitmap used by that frame. A draw notification should make the refilled cache visible to the query.
- evidence: read
- severity: low
- fix:
- size: function
- cause: live registration tied to direct upload
- confidence: sure

## The texture replacement predicate says glyph pages will be rewritten
- where: packages/renderer/src/cache/GLTextureCache.ts:117 (replaces)
- scenario: After a raw glyph page claims an id, ask whether a registered texture under the same id would rewrite it. replaces returns true because the page has no image source, while uploadRegistered refuses the write. stagePattern can therefore flush a pending run for a write that will never happen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rewrite predicate omits page collision guard
- confidence: sure

## Reloading an image at the same URL and dimensions leaves stale GPU pixels
- where: packages/renderer/src/cache/GLTextureCache.ts:121 (rewrites)
- scenario: Register a loaded HTMLImageElement pointing at an HTTP image served with no-store, draw it, then reload that element from the same URL after the server changes the picture at the same dimensions. Once the new image loads, the object, currentSrc, and dimensions still match the old upload. Both replaces and the upload path treat it as unchanged, so registered shader textures and patterns continue to show the old picture.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: image content changes keyed only by URL and dimensions
- confidence: sure

## The gradient ramp blurs hard stops across several pixels on large shapes
- where: packages/renderer/src/cache/GradientRampAtlas.ts:50 (buildGradientRamp)
- scenario: Fill a 1,000-pixel-wide rectangle with an opaque red-to-blue gradient whose two stops at 0.5 form a hard edge. The adjacent ramp texels represent opposite sides of the edge, but the linear sampler blends red and blue over about four pixels. A hard edge should change color without that intermediate band.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/bakeCache.ts
- size: design
- cause: fixed-resolution linear sampling across a discontinuity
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

<!-- done: 4 findings, files read: 12 -->
