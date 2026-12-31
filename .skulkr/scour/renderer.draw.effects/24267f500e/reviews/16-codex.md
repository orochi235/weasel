## Short boolean uniform arrays change nonzero numeric flags to false
- where: packages/renderer/src/draw/customShader.ts:174 (setUniformArray)
- scenario: Supply `[0.5]` as an enabled flag to a GLSL `bool[2]` uniform. The short write pads with a Float32Array, then the WebGL uploader converts it to Int32Array, turning 0.5 into zero. The corresponding full plain-array write also takes the integer upload path, while a lone bool written with the same numeric value takes the float path and becomes true. Numeric boolean flags should have the same truth conversion in arrays and scalars.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/uniformUpload.ts
- size: function
- cause: integer truncation before boolean conversion
- confidence: sure

## Nested isolated opacity is applied in the wrong order for pick claims
- where: packages/renderer/src/draw/idFrame.ts:29 (composeMapping)
- scenario: Render an opaque rectangle with pickId 7 inside an isolated group at alpha 0.5, inside a second isolated group with a color matrix doubling alpha. Use minAlpha 0.75. Color compositing produces alpha 0.5 at the inner boundary and then alpha 1 at the outer boundary. The pick mapping multiplies the group alphas together separately from the matrices, so the leaf tests as clamp(2 × 1) × 0.5 = 0.5. The inner ID composite uses the same combined mapping, so the outer group receives no child ID and the visible rectangle comes back as 0.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts, packages/renderer/src/shaders/idOutput.ts
- size: design
- cause: collapsing sequential opacity and clamped color operations into one mapping
- confidence: sure

## Direct dispatch sends grown glyph corners to a shader that reads them as bold shifts
- where: packages/renderer/src/draw/flushBatch.ts:47 (flushBatch)
- scenario: Drive `dispatch` and `flushBatch` with a `DrawContext` that uses the documented default `batchFill` and omits `batchVariants`. Draw small atlas text such that `QuadGrowth.at` returns a positive margin. The text code still grows those quads and packs 0, 2, 6 and 4 into their corners' `a_post` values. The fallback program interpolates those values directly as synthetic bold, lowering the distance-field threshold by whole units across the glyph and filling or corrupting its quad. The direct path needs either the area program or ordinary glyph vertices.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/text.ts
- size: function
- cause: area vertex encoding without the matching shader
- confidence: sure

## Files read

packages/renderer/src/draw/customShader.ts
packages/renderer/src/draw/drawContext.ts
packages/renderer/src/draw/drawTriangles.ts
packages/renderer/src/draw/effects.ts
packages/renderer/src/draw/flattenTolerance.ts
packages/renderer/src/draw/flushBatch.ts
packages/renderer/src/draw/foldColor.ts
packages/renderer/src/draw/glyphArea.ts
packages/renderer/src/draw/gradient.ts
packages/renderer/src/draw/groupEffects.ts
packages/renderer/src/draw/idComposite.ts
packages/renderer/src/draw/idFrame.ts
packages/renderer/src/draw/idRender.ts

<!-- done: 3 findings, files read: 13 -->
