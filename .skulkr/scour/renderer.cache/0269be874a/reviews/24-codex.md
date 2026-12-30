## The gradient atlas blurs hard stops and can erase narrow bands
- where: packages/renderer/src/cache/GradientRampAtlas.ts:50 (buildGradientRamp)
- scenario: Render a 2048-pixel-wide gradient with coincident red and blue stops at 0.5, as produced by the hard-edge band conversion in packages/renderer/src/meshPaint/meshStops.test.ts. Adjacent texels straddle the stop and linear filtering blends them across about eight screen pixels. A narrow band between sample positions can disappear entirely. The ramp's discontinuities should remain hard.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/batch.ts, packages/renderer/src/shaders/batchFill.ts, packages/renderer/src/shaders/gradFill.ts, packages/renderer/src/gpu/webgpu/wgsl/batchFill.ts, packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts
- size: design
- cause: uniform samples with linear interpolation across discontinuities
- confidence: sure

## A registered image first encountered during a reload can miss its redraw
- where: packages/renderer/src/cache/GLTextureCache.ts:105 (holdsOrCanUpload)
- scenario: Register a fully loaded HTMLImageElement, change its src before the renderer first draws that handle, and render while the new request is pending. With no cached texture, both the pattern staging check and the registered upload can return before shownPixels installs imageLoadCount's load listener. The request then completes without notifying the demand-driven canvas via subscribeImageReady, leaving the paint blank until something else requests a frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: image load observation starts only after an upload can succeed
- confidence: sure

## Small SVG pattern tiles keep a large raster floor alive
- where: packages/renderer/src/cache/GLTextureCache.ts:121 (uploadRegistered)
- scenario: Zoom an SVG image pattern enough to establish a high raster floor after a shrink and regrow, then zoom out until the pattern repeats in small tiles. The pattern code computes the actual device-pixel tile size for noteTextureDrawnAt, but the registered draw callback records the same bitmap with UNSIZED through contextResources.ts. vectorRaster.ts then counts the small tile as a draw large enough to need the high floor. A second renderer sitting still with only small tiles can keep the floor from expiring even while the active renderer advances beyond the idle threshold.
- evidence: read
- severity: medium
- fix: packages/renderer/src/contextResources.ts, packages/renderer/src/draw/patternBatch.ts, packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/retain/RetainedSources.ts
- size: design
- cause: sized pattern draws lose their size in registered draw tracking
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

<!-- done: 3 findings, files read: 13 -->
