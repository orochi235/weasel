## A registered image can bind glyph page pixels after an ID collision
- where: packages/renderer/src/cache/GLTextureCache.ts:105 (uploadRegistered)
- scenario: Draw a glyph page, then register an image using the same string ID and use it in a pattern. The image upload warns and returns success under that ID, so patternBatch subsequently gets the page from texture(id) and samples glyph pixels. A failed image upload should prevent the image draw from binding the page.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/patternBatch.ts, packages/renderer/src/draw/uploadTexture.ts
- size: design
- cause: collision reported as a successful upload
- confidence: sure

## A narrow gradient stripe can disappear entirely
- where: packages/renderer/src/cache/GradientRampAtlas.ts:51 (buildGradientRamp)
- scenario: Paint a 4000 px-wide gradient with black at 0, a black-to-white hard stop at 0.500, a white-to-black hard stop at 0.501, and black at 1. The paint sampler returns white over a four-pixel stripe, but neither 127/255 nor 128/255 falls in that interval. The atlas stores only black and the rendered stripe disappears.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/batch.ts
- size: design
- cause: uniform ramp samples can skip an entire stop interval
- confidence: sure

## A marker that reads paint can crash on application metadata
- where: packages/renderer/src/cache/markerCommandCache.ts:62 (readsKey)
- scenario: Register a marker with reads: ['paint'] whose path chooses an outline from the line paint's color. Pass a valid solid paint object that also carries application metadata with a back-reference to the paint, such as an editor model attached to the paint object. The solid paint itself draws normally, but adding the marker makes markerReadsKey stringify the whole paint and throw before the head can draw.
- evidence: read
- severity: low
- fix: packages/stroke/src/markerHeads.ts
- size: design
- cause: unrestricted serialization of a declared stroke field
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

<!-- done: 3 findings, files read: 12 -->
