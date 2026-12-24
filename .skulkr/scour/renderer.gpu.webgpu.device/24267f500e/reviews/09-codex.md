## Disposing an old GPU wrapper twice revokes its replacement's canvas
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:274 (dispose)
- scenario: Open a canvas through openWebGPU, dispose the returned device, open a replacement on the same canvas, then call the first device's dispose again from a second cleanup path. The old device unconfigures the replacement's context and erases its claim, so the replacement cannot present and a third open can take the canvas. Disposing a released wrapper should leave the current owner alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown lacks an ownership or disposed check
- confidence: sure

## Clamping a partial viewport rescales shaders supplied as whole WGSL modules
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:186 (applyViewport)
- scenario: Register a WGSL module with its own vertex entry point, as the renderer README permits, that returns a quad with a feature on its horizontal centerline. Draw it in a 100-pixel viewport starting at x = -50 on the target, using the renderer's target origin. The centerline belongs at x = 0, but the device sets a viewport starting at 0 with width 50, so the feature moves to x = 25. The compensating fold is only applied by shaders that opt into the kit's viewport-fold uniform. The visible region should be a crop of the original draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: clamped viewport assumes the shader applies the fold
- confidence: sure

## A queue flush can change the active viewport and scissor without a setter call
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:129 (begin), packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:166 (setViewport), packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:173 (setScissor)
- scenario: Begin a pass with a reusable rect covering the left half, issue a draw, then update that rect to describe the right half for a future pass. A write to a buffer used by the first draw flushes and resumes the current pass. The resumed pass picks up the right-half rect, while the first draw used the left half and no viewport or scissor setter ran in between. The pass should retain the values passed when its state was set.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pass state keeps caller-owned rectangles by reference
- confidence: sure

## Texture setters accept sampler names omitted from uniform lookup
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:300 (setTexture)
- scenario: Create a program with two sampled textures, look up only one of them, and call setTexture for the omitted one. has returns false for the omitted sampler, but the next draw uses the supplied texture in place of the dummy. The GpuProgram lookup contract says setters ignore names left out of lookup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: texture setter bypasses the uniform lookup gate
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
packages/renderer/src/gpu/webgpu/canvasClaims.ts
packages/renderer/src/gpu/webgpu/deviceLoss.ts
packages/renderer/src/gpu/webgpu/flags.ts
packages/renderer/src/gpu/webgpu/openWebGPU.ts
packages/renderer/src/gpu/webgpu/requestRendererDevice.ts
packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts
packages/renderer/src/gpu/webgpu/wgpuFrame.ts
packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
packages/renderer/src/gpu/webgpu/wgpuProgram.ts

<!-- done: 4 findings, files read: 10 -->
