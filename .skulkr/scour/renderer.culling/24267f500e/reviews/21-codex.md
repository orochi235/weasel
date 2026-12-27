## A permanently lost renderer retains uploaded texture sources
- where: packages/renderer/src/contextResources.ts:216 (contextLost)
- scenario: Draw with a registered image texture, lose the WebGL context, and unregister the texture while the renderer remains mounted awaiting restoration. The image cache stops participating in global queries, but the separate texture cache still holds the source in its strong `sources` map. Lost renderers skip the frame sweep, so the source survives until restoration or disposal even though the GPU copy is gone.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts
- size: function
- cause: context loss only abandons the image cache
- confidence: sure

## A failed restoration deletes batches from the previous context generation
- where: packages/renderer/src/contextResources.ts:199 (dropLost)
- scenario: Restore WebGL after rendering a frame that populated batch buffers. If batch-program creation fails on restore, or quad allocation fails before the new DrawBatch is assigned, the restore catch calls the disposal closures with the old DrawBatch still installed. Program creation failure also leaves the old batch program installed. WebGL receives delete calls for objects from before the context loss, which can leave an INVALID_OPERATION visible to the owner of a shared context. The failure cleanup should only delete allocations made during the failed rebuild.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale batch fields survive the generation reset
- confidence: sure

## The culling oracle treats an effect's maximum reach as guaranteed paint
- where: packages/renderer/src/cullTree.fixture.ts:186 (paintsInside)
- scenario: Put an image immediately to the right of the view in a group whose effect declares reach 10 and shifts pixels only to the right. The backwards expansion looks 10 pixels in every direction and reports that the image must stay, even though the effect moves it farther from the view. The generator uses the same expansion for a placeholder effect with no renderer program, which would instead draw straight through. This makes the property reject a culler that can prove those commands miss.
- evidence: read
- severity: low
- fix:
- size: function
- cause: maximum sampling distance used as a positive coverage witness
- confidence: sure

## Blurring a translucent shadow changes how its interior responds to a parent color matrix
- where: packages/renderer/src/dropShadow.ts:94 (dropShadowCommand)
- scenario: Draw a shadow of color alpha 0.4 inside a group whose color matrix doubles alpha. With blur zero, the solid receives the matrix on alpha 0.4 and the center reaches 0.8. With blur 8 on a large box, the shadow stack reaches alpha 1, the composite applies the matrix and clamps to 1, then the generated group's alpha brings it back to 0.4. The documented full-color interior should respond the same way in both cases.
- evidence: read
- severity: low
- fix: packages/renderer/src/effects/effectPrelude.ts, packages/renderer/src/gpu/webgpu/wgsl/composite.ts
- size: design
- cause: shadow color alpha moves across the inherited color-matrix operation
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/deviceScale.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 4 findings, files read: 8 -->
