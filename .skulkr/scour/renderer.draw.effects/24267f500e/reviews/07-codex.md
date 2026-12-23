## Nested isolated color matrices skip intermediate alpha clamping during picking
- where: packages/renderer/src/draw/idFrame.ts:28 (composeMapping)
- scenario: Nest two isolated groups with alpha-channel matrix scales of 0.5 outside and 2 inside. An opaque child reaches visible alpha 0.5 because the inner composite clamps to 1. With minAlpha 0.75, the composed pick mapping instead gives alpha 1 and lets that pixel claim an ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/shaders/idOutput.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: matrix composition loses intermediate clamps
- confidence: sure

## A nested destination-out group can make erased pixels pickable
- where: packages/renderer/src/draw/idComposite.ts:135 (ID_COMPOSITE_FRAG)
- scenario: Inside a group with a blur and a color matrix that adds 0.5 to alpha, cut a small hole in an opaque fill with an opaque destination-out group that has its own ID. Both blend contributions are zero in the hole, but the ID shader maps the zero source contribution through the outer alpha bias and writes the eraser's ID. The outer blur spreads the surrounding fill back into the hole, and the outer composite now reports the eraser there instead of falling back to the outer group's ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: function
- cause: outer bias applied to zero blend contributions
- confidence: likely

## Rectangular ID reads can cull visible effect pixels on rounded buffers
- where: packages/renderer/src/draw/idRender.ts:67 (drawIdFrame)
- scenario: At DPR 1.25, a 100 × 5 CSS pixel canvas can have a 125 × 6 device buffer. An effect that shifts its source upward 64 device pixels can bring a shape below the canvas into its bottom row. The vertical reach is 64 / 1.2 CSS pixels, while the culler allows only 64 / 1.25 plus one CSS pixel of slack. A shape starting 52.5 CSS pixels below the canvas can appear in a full-frame ID read and be omitted from a read of the bottom row alone.
- evidence: read
- severity: low
- fix: packages/renderer/src/cullDrawCommands.ts
- size: function
- cause: scalar cull scale on an anisotropic buffer
- confidence: sure

## Custom shader commands can inherit an omitted uniform from an earlier draw
- where: packages/renderer/src/draw/customShader.ts:198 (drawShader)
- scenario: A shader exposes a float tint strength. Draw one command with strength 1, then another command for the same program with an empty uniforms map. The second command reads strength 1, while drawing that command by itself after compilation reads the GPU's initial zero. Removing the first command or changing draw order changes the second command's pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: partial command uniforms mutate persistent program state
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
