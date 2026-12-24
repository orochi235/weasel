## A scalar write followed by a whole-array write leaves array elements live on omission
- where: packages/renderer/src/draw/customShader.ts:203 (setUniforms)
- scenario: Draw a shader with active `uniform float weights[3]` and `{ weights: 0.5 }`, then with `{ weights: [0.2, 0.4, 0.6] }`, then with an empty uniform map. The first scalar write uses the bare name's slot-zero location. It records a scalar reset forever, so the third draw leaves slots 1 and 2 at 0.4 and 0.6 even though omitted uniforms are documented to read as zero.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: function
- cause: the reset records the first caller value's shape instead of the span written
- confidence: sure

## Pixel flattening can exceed its requested device-pixel tolerance on rounded buffers
- where: packages/renderer/src/draw/flattenTolerance.ts:32 (inCssPixels)
- scenario: Render a 102-CSS-pixel-wide canvas at DPR 1.25 with a 128-pixel backing width and set `flattenTolerance: { px: 0.625 }`. At identity scale the conversion and octave snap allow a 0.5-unit deviation, which is about 0.627 backing pixels horizontally. The option promises an upper bound in device pixels.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: nominal DPR substitutes for the rounded buffer's two actual scales
- confidence: sure

## Picking flattens nested color matrices across a clamp that color rendering applies
- where: packages/renderer/src/draw/idFrame.ts:28 (composeMapping)
- scenario: Put an opaque child with pick ID 12 and red 0.75 in an isolated group that doubles red. Put that group in a second isolated group whose alpha row is 1.5 minus red. The color passes clamp inner red to 1, so the final alpha is 0.5 and the child should claim at `minAlpha: 0.25`. Composing the matrices before testing uses red 1.5, gives alpha 0, and loses ID 12 before the outer composite.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: precomposed matrices omit intermediate clamps at isolation boundaries
- confidence: sure

## An alpha-growing effect loses a child's ID within the child's painted area
- where: packages/renderer/src/draw/groupEffects.ts:158 (drawGroupWithEffects)
- scenario: In a group using `dilate({ radius: 4 })`, draw a half-opacity rectangle with its own pick ID immediately beside an opaque idless rectangle. Read a pixel inside the translucent rectangle within four pixels of the opaque one at `minAlpha: 0.75`. The child ID is discarded at its original alpha of 0.5. Dilation then raises that pixel to alpha 1, but the ID composite has no child ID left and returns no ID. Keeping the child claim until the final alpha test would preserve the child ID within its original coverage.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idFrame.ts, packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: child IDs are thresholded before effect passes change coverage
- confidence: likely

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

<!-- done: 4 findings, files read: 13 -->
