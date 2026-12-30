## The gradient atlas turns hard stops into visible blends
- where: packages/renderer/src/cache/GradientRampAtlas.ts:50 (buildGradientRamp)
- scenario: Draw a 1,000 px linear gradient with red and blue stops sharing offset 0.5. The row puts the last red and first blue samples one texel apart and linear filtering blends them over about four screen pixels. The hard stop should jump directly from red to blue, as the ramp sampler specifies.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/draw/batch.ts, gradient shaders
- size: design
- cause: linear interpolation across discontinuous samples
- confidence: sure

## A registered texture reports its pending replacement as already drawn
- where: packages/renderer/src/cache/GLTextureCache.ts:121 (uploadRegistered)
- scenario: Draw a registered texture, then replace its source under the same id with an HTML image still loading. The cache correctly keeps sampling the previous source's texture but reports a draw of the pending image to GLImageCache. A latest-frame query then reports that the pending image was drawn and no longer reports the source whose pixels are still on screen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: draw callback uses requested source instead of uploaded source
- confidence: sure

## A second ramp lookup can invalidate the first ramp's coordinate before the draw
- where: packages/renderer/src/cache/GradientRampAtlas.ts:172 (claimRow)
- scenario: A registered paint kind uses the documented PaintBindContext.ramp API for two ramps in one shader binding. Start with 15 of the initial 16 rows filled and request two new ramps. The first lookup returns 15.5/16. The second doubles the height to 32 on the same texture object, so the shader's first coordinate now points at row 31 instead of row 15. Both returned coordinates should address their ramps for the draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/paintKindTypes.ts
- size: design
- cause: normalized coordinates escape before all rows are allocated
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
