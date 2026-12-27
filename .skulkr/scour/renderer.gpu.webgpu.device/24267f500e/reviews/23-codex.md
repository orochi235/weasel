## A trial can report success while a candidate pipeline is still awaiting refusal
- where: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts:179 (trialWaits)
- scenario: Draw the candidate in an instanced layout its predecessor has never used, then hold it in trial while its error scopes are pending. The predecessor's layouts all pass, so trialWaits returns no promises and candidate.settled() resolves even though candidate.ready() is false. If the GPU then refuses the instanced layout while the trial still holds, settle() throws after settled() already reported success.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: trial waits enumerate only keys found in the predecessor
- confidence: sure

## A partially clipped viewport shifts draws from complete WGSL modules without the kit fold
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:234 (applyViewport)
- scenario: Draw with the plain vertex shader used in missingAttribute.browser.test.ts and change the viewport on its 4×4 canvas to x=-2, width=4. The shader writes clip x=0 directly. Its x=0 position should land on the left edge at pixel coordinate 0, but the clamped viewport maps it to coordinate 1. WebGPU computes the correction yet WebGPUDevice.draw only binds it for a module that declares the kit fold.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport clamping assumes vertex code applies an optional correction
- confidence: sure

## Drawing a new pipeline can invalidate mipmaps even when the GPU refuses the draw
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:215 (draw)
- scenario: Render into a color target, generate its mipmaps, then ask to draw a shader that expects an integer input using a geometry supplying floats at that location. The first call has a pipeline whose validation is still pending. It drops the target's mipmaps before submitting a command buffer the GPU discards, so later minified sampling uses only level 0 even though the color pixels and generated levels were untouched.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
- size: design
- cause: sampling state is committed before pipeline validation
- confidence: sure

## Binding layouts reject shaders that fit the device's per-stage limits
- where: packages/renderer/src/gpu/webgpu/wgpuBindings.ts:27 (layoutEntry)
- scenario: Register a whole WGSL module with a vertex stage that reads a displacement texture and a fragment stage that combines 16 textures using textureLoad. On a device with maxSampledTexturesPerShaderStage=16 each stage fits, but the layout marks all 17 bindings visible to both stages. The GPU rejects the pipeline layout and the shader cannot draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: binding visibility is assigned without stage usage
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
