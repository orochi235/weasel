## Ending a shader trial leaves existing registration waits blocked on GPU answers
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:260 (settled)
- scenario: Call WeaselRenderer.registerProgramAsync to replace a shader whose predecessor has a working pipeline. Once the replacement is waiting on its pipeline error scopes, dispose the renderer or supersede that replacement. CustomPrograms.discardPending ends the trial and deletes the candidate, but the already-started await still waits for every GPU answer in that batch. The GpuProgram contract says the trial wait ends early when the trial ends or the program is deleted.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: trial cancellation is checked only between batches of GPU promises
- confidence: sure

## Partially off-canvas targets squeeze whole-module WGSL draws into the visible area
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:242 (applyViewport)
- scenario: On a 100 by 100 WebGPU renderer, call setTarget with origin x = -50 and y = 0 at DPR 1. Draw a shader command with a whole WGSL module whose vertex entry point maps the quad to clip space and whose fragment stage colors the two halves differently using interpolated UVs. Only the right half should remain on screen. Frame.applyViewport installs a 50-pixel viewport, and WebGPUDevice.draw only binds the compensating scale and offset for programs that already declare the kit's group-2 binding. The documented whole-module form renders both halves compressed into 50 pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport clamping relies on a vertex transform absent from standalone modules
- confidence: sure

## A missing integer vertex input invalidates a whole-module shader draw
- where: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts:111 (ensurePipeline)
- scenario: Register a whole WGSL module that takes the usual vec2f position and an additional u32 vertex flag at location 2, then draw it as a shader command. The renderer's quad supplies position and UV only. The WebGPU pipeline adds a float32x4 fallback for location 2, which fails vertex input validation against u32. The fallback promises a disabled attribute's default value, so the shader should see the integer form of zero and still draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: fallback vertex formats ignore reflected input types
- confidence: sure

## Programs report ready while their newly created pipelines are still unanswered
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:239 (ready)
- scenario: Let the renderer's shader modules finish, then render the first frame that uses a new blend or stencil state. Call WeaselRenderer.programsReady immediately after render. ensurePipeline has added the new pipeline to program.unsettled and the error scope promises have yet to settle, but ready returns true for the program because it is outside a replacement trial. The renderer documents that it waits for every started pipeline as well as every shader module.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readiness outside trials checks only module compilation
- confidence: sure

## Bind group layouts charge each texture against both shader stages
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:433 (layoutEntry)
- scenario: Register a valid whole WGSL module with a displacement texture used only by the vertex entry point and 16 color textures used only by the fragment entry point, on a device with the default limit of 16 sampled textures per shader stage. Each entry point fits the limit. The renderer's explicit bind group layout makes all 17 textures visible to both stages, so layout or pipeline validation refuses the draw even though stage-specific visibility would fit.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: fixed two-stage visibility for reflected bindings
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
<!-- done: 5 findings, files read: 10 -->
