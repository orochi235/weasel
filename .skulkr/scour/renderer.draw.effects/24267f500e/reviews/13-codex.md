## A rejected uniform write can leave a later value stuck across draws
- where: packages/renderer/src/draw/customShader.ts:238 (setUniforms)
- scenario: In production, a shader command supplies a scalar for a vec2 uniform. setUniform skips it, but setUniforms records a scalar zero as the reset value. The next command supplies a valid pair, and the command after that omits the uniform. The reset is refused because its value is still a scalar, so the third command sees the second command's pair instead of zero.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reset defaults recorded for skipped writes
- confidence: sure

## Nested isolated color matrices can replace a visible child's ID with the outer group's ID
- where: packages/renderer/src/draw/idFrame.ts:29 (composeMapping)
- scenario: An isolated outer group with ID 8 maps alpha to clamp(1.5 − alpha). An isolated inner group doubles alpha, and its only child is a rectangle with ID 3 and opacity 0.9. At minAlpha 0.4, the rendered rectangle qualifies because the inner composite clamps to 1 and the outer composite produces alpha 0.5. The child and inner composite instead test the combined expression 1.5 − 2 × 0.9, which is negative. The outer composite sees a qualifying pixel with no child ID and returns 8 instead of 3.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: isolated mappings flattened across an intermediate clamp
- confidence: sure

## An ID can survive a partial eraser because an unrelated backdrop is opaque
- where: packages/renderer/src/draw/idComposite.ts:135 (ID_COMPOSITE_FRAG)
- scenario: At minAlpha 0.5, draw a tagged rectangle with alpha 0.6 and then erase it with a destination-out group at alpha 0.25. The remaining tagged contribution is 0.45 and the ID is cleared over transparency. Add an opaque untagged rectangle underneath and repeat. The ID now survives because the eraser tests 0.75, the residual alpha of the entire backdrop, against the cutoff. The tagged rectangle contributes the same 0.45 in both cases.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idFrame.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: destination ID clearance uses aggregate color alpha
- confidence: sure

## An effect that raises opacity can lose the child ID at the original pixel
- where: packages/renderer/src/draw/groupEffects.ts:158 (drawGroupWithEffects)
- scenario: Draw a rectangle with pickId 3 at alpha 0.3 inside an effect group with pickId 8. The pass doubles premultiplied RGBA at each pixel and has reach 0. At minAlpha 0.5 a pixel inside the rectangle is now visible at alpha 0.6, but the child had already failed the cutoff in the original surface. The final composite returns 8 there, even though the effect only changed opacity and the pixel came from child 3.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idFrame.ts, packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: child coverage threshold applied before effects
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

<!-- done: 4 findings, files read: 13 -->
