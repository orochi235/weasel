## Nested isolated opacity is applied on the wrong side of an outer alpha matrix for picking
- where: packages/renderer/src/draw/idFrame.ts:28 (composeMapping)
- scenario: Put an opaque path with a child pick ID inside an isolated group with alpha 0.5, then inside another isolated group whose color matrix doubles alpha. At minAlpha 0.75 the rendered pixel is opaque, but the inner ID composite evaluates clamp(2 × 1) × 0.5 and suppresses the child ID. The outer composite can only use its fallback ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/shaders/idOutput.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: collapsed mappings lose the order of opacity and intermediate clamps
- confidence: sure

## Alpha-raising effects can discard a child ID at a pixel the child painted
- where: packages/renderer/src/draw/groupEffects.ts:171 (drawGroupWithEffects)
- scenario: Draw a half-opacity path with a pick ID inside an effect group carrying a different ID, using a pointwise effect that makes the path fully opaque and minAlpha 0.75. The child fails the threshold while drawing the input surface, so its ID is absent when the opaque output is composited. The interior picks the group fallback even though the visible output is from the child at that pixel.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idFrame.ts, packages/renderer/src/draw/idComposite.ts
- size: design
- cause: ID threshold applied before the effect changes alpha
- confidence: sure

## An enclosing alpha bias can give an eraser a pick ID in a fully erased pixel
- where: packages/renderer/src/draw/idComposite.ts:133 (ID_COMPOSITE_FRAG)
- scenario: Inside an isolated group with an alpha bias of +0.5, cover opaque tagged paint with an opaque tagged destination-out group. The eraser adds zero and leaves zero, so the inner composite should clear the ID. Instead owedAlpha maps the zero added contribution to 0.5 and writes the eraser's ID into the isolated surface. If a later sibling paints the hole without a pick ID, the outer composite sees visible color and promotes the stale eraser ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: function
- cause: enclosing color bias treats absent blend contributions as paint
- confidence: sure

## Rectangular ID reads can cull effects that reach the requested row
- where: packages/renderer/src/draw/idRender.ts:67 (drawIdFrame)
- scenario: Render into a fractional CSS-sized canvas where rounding the backing buffer makes scaleX greater than scaleY. Read a rectangle just beyond an effect group's geometry, vertically, with a device-pixel effect reach large enough that the difference between reach / scaleY and reach / scaleX exceeds the cull slack. A full ID read includes the group's spread there. The rectangular read can cull the entire group because it converts the vertical reach with scaleX.
- evidence: read
- severity: low
- fix: packages/renderer/src/cullDrawCommands.ts
- size: function
- cause: anisotropic device scale reduced to its horizontal component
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
