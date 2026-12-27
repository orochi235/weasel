## Raw WGSL draws are stretched into the visible part of an off-target viewport
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:226 (draw)
- scenario: Draw a triangle using a standalone WGSL vertex entry point that returns clip positions directly, as in the low-level device API, into a 64×64 target with viewport { x: -32, y: 0, width: 64, height: 64 }. A vertex at clip x = 0 should land at target x = 0. Frame.applyViewport applies a 32-pixel viewport and draw supplies the correction only to programs that declare the kit fold, so the raw shader's vertex lands at x = 16.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts
- size: design
- cause: viewport correction requires shader opt-in
- confidence: sure

## A refused first draw disables valid mipmaps on its destination
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:215 (draw)
- scenario: Generate mipmaps for a single-sampled target's color texture, begin a load pass on that target and draw with a newly created pipeline that fails GPU validation, such as a shader whose vertex scalar kind disagrees with the geometry's. The isolated draw writes nothing, yet dropMips has already made later draws sample only level 0, and the pipeline's refusal handler leaves those still-valid mips disabled.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
- size: design
- cause: mip invalidation precedes pipeline validation
- confidence: sure

## Pipeline creation failures bypass the caller's WebGPU error scope
- where: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts:142 (ensurePipeline)
- scenario: Use a caller-owned GPUDevice and wrap a shader replacement in pushErrorScope('validation') and popErrorScope(), as the renderer's parity harness does around GPU work. If a replacement compiles as WGSL but its pipeline fails validation during the trial, the inner scope consumes the error. The caller's scope can resolve to null, since the trial creates the pipeline without drawing it. A synthetic uncapturederror event goes to unrelated device listeners even though the caller had opted to capture validation errors.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: inner error scopes re-emit captured errors as uncaptured events
- confidence: sure

## A replacement can report ready while its other trial pipelines are outstanding
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:245 (ready)
- scenario: Draw a custom shader in two states, such as an ordinary color pass and an ID pass, then register a replacement whose module compiles. If the GPU refuses the first trial pipeline while it still owes an answer for the second, refusePipeline stores failure, trialAnswers returns an empty list, and ready returns true even though unsettled still contains the second pipeline. GpuProgram.ready promises that the GPU has answered every pipeline already made.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: failure bypasses outstanding pipeline checks
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
packages/renderer/src/gpu/webgpu/canvasClaims.ts
packages/renderer/src/gpu/webgpu/deviceLoss.ts
packages/renderer/src/gpu/webgpu/flags.ts
packages/renderer/src/gpu/webgpu/openWebGPU.ts
packages/renderer/src/gpu/webgpu/requestRendererDevice.ts
packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts
packages/renderer/src/gpu/webgpu/wgpuBindings.ts
packages/renderer/src/gpu/webgpu/wgpuFrame.ts
packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
packages/renderer/src/gpu/webgpu/wgpuProgram.ts
<!-- done: 4 findings, files read: 11 -->
