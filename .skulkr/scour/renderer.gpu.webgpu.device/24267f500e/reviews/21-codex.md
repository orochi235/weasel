## Raw WGSL shaders are rescaled when the viewport crosses the target edge
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:234 (Frame.applyViewport)
- scenario: Use the renderer README's custom-module path with an explicit @vertex entry point that returns clip coordinates directly. In a 100-pixel-wide target, draw through a viewport at x = -50 with width 100. Clip-space x = 0 should land at x = 0. The backend clamps the viewport to [0, 50] and only applies the compensating transform to shaders with the kit's NDC binding. The raw program instead places that vertex at x = 25 and squeezes the entire draw into the visible half.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport compensation requires a shader-side transform that raw programs lack
- confidence: sure

## WGSL bindings consume resource limits in stages that never use them
- where: packages/renderer/src/gpu/webgpu/wgpuBindings.ts:27 (layoutEntry)
- scenario: A custom WGSL program uses one texture for vertex displacement and 16 separate textures for fragment material selection on a device with the default limit of 16 sampled textures per stage. Each entry point is within its limit. The renderer marks all 17 bindings visible to both stages, so the GPU refuses the layout and the program cannot draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: unconditional vertex and fragment visibility
- confidence: sure

## A caller's WebGPU error scope misses pipeline creation errors
- where: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts:142 (ensurePipeline)
- scenario: A host supplies its GPUDevice and uses pushErrorScope('validation') around the first draw of a custom shader to collect GPU errors, as the repository's scoped parity helper does. If the module compiles but pipeline creation fails, the renderer's inner scope consumes the pipeline error. The renderer dispatches an uncapturederror event instead. The caller sees at most a secondary error from using the invalid pipeline, and a replacement trial that only creates the pipeline can leave the caller's scope empty.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: scoped errors are forwarded as events that bypass the caller's scope
- confidence: sure

## A superseded shader replacement can still reject its registration promise
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:264 (WgpuProgram.settled)
- scenario: Await registerProgramAsync for a replacement of a shader that has drawn. Its pipeline fails validation, and the host's uncapturederror listener responds by registering a corrected replacement. The renderer records the first failure before synchronously notifying that listener, which supersedes and deletes the first candidate before its wait resumes. The first promise still rejects because settled calls settle after leaving the loop on deletion. The registration API says a replacement superseded while waiting resolves.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: cancellation exits the wait but leaves the final failure check active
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
