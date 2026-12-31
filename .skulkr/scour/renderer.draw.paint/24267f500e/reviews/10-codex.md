## A retained thumbnail keeps an oversized SVG raster floor active
- where: packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)
- scenario: Display an SVG large, shrink it to a thumbnail, then grow it again so the vector raster cache establishes a resolution floor. Return to thumbnail size and keep rendering the same retained commands for over 120 frames. The redraw records the thumbnail dimensions through drawImage, but every retained hit calls noteDrawn without them. The resulting infinite size qualifies as a draw at the floor in vectorRaster.floorIdle, so later small requests cannot retire the floor while the thumbnail stays on screen. Replaying the surface should preserve the size the bitmap was shown at.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/retain/RetainedSources.ts
- size: design
- cause: Retained sources discard drawn dimensions.
- confidence: sure

## A gradient stroke turns white where an anchor has no vertex color
- where: packages/renderer/src/draw/pathPaint.ts:203 (drawStrokeRibbon)
- scenario: Draw a path with a red-to-blue gradient stroke and supply vertexColors for only its first anchor. Stroke.vertexColors documents that missing entries fall back to the plain stroke paint. The renderer selects the vertex-color pipeline for the entire ribbon, with a white base for gradients, so the remaining anchors become white at the gradient opacity. The stencil route makes the same substitution in drawStenciledRibbon.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/vertexColors.ts, packages/renderer/src/draw/clippedTrim.ts, packages/paint/src/paint.ts
- size: design
- cause: The vertex-color pipeline has a solid fallback for every paint kind.
- confidence: sure

## A small SVG pattern registers as an unbounded draw for raster retention
- where: packages/renderer/src/draw/patternBatch.ts:113 (stagePattern)
- scenario: After a URL-backed SVG image pattern establishes a raster floor through a shrink and grow cycle, reduce its tile extent below that floor. noteTileDrawnAt supplies the small size to the image owner, but the registered upload records the same source with no size via GLTextureCache. The latest frame consequently looks like an infinite-size draw to vectorRaster.floorIdle, so continuous frames of small tiles keep the floor active. The standalone path through bindPattern also uploads without passing the known size.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/cache/GLTextureCache.ts
- size: design
- cause: The device extent reaches the raster request but never the draw record.
- confidence: sure

## Binding a second ramp can invalidate the first ramp's coordinate before the draw
- where: packages/renderer/src/draw/paintBind.ts:45 (paintBindContext)
- scenario: Register a paint that blends two ramps and calls ctx.ramp for both during bind. Fill the current atlas with earlier gradients, then have the paint first request a ramp already in the atlas and then a new one. The second call grows the atlas in place, and the first call's returned normalized v now addresses a different row or a blend between rows. The subsequent draw should blend the two requested ramps regardless of which gradients ran earlier in the frame.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKindTypes.ts, packages/renderer/src/cache/GradientRampAtlas.ts
- size: design
- cause: Eager row normalization against a mutable atlas height.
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

<!-- done: 4 findings, files read: 10 -->
