## A full WGSL module draws at the wrong scale in a partially clipped viewport
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:225 (draw)
- scenario: Register a shader with its own WGSL entry points as documented, and draw it in a renderer rect 100 pixels wide starting 50 pixels left of a 50-pixel canvas. The viewport is clamped to 50 pixels and the full clip-space image is squeezed into it. The canvas should show the right half of the 100-pixel image. Only modules with the kit's viewport uniform receive the fold.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport clamping relies on shader opt-in
- confidence: sure

## WGSL sampler arrays silently ignore bracketed element names
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:209 (textureName)
- scenario: Look up a sampler array named u_layers and call setTexture('u_layers[1]', texture). The lookup gate accepts the name and WebGL binds element 1. WGSL searches for a literal declaration or array named u_layers[1], misses u_layers_1, and leaves that slot unchanged. Out-of-range bracketed elements also bypass the range check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sampler lookup skips bracketed element parsing
- confidence: sure

## Binding visibility can reject a shader within both stages' resource limits
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:381 (layoutEntry)
- scenario: On a device allowing 16 sampled textures per stage, a full shader module can read one displacement texture in its vertex entry point and 16 material textures in its fragment entry point. Each stage is within its limit, but the renderer declares every texture visible to both stages, which counts 17 against each limit and makes the pipeline invalid.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: all bindings use both shader stages
- confidence: sure

## A pipeline creation failure outside validation can poison later submissions
- where: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts:111 (ensurePipeline)
- scenario: A GPU out-of-memory or internal error while creating a pipeline leaves an invalid pipeline object. The validation scope returns no matching error, so the renderer removes it from the unsettled set and keeps it in the cache as usable. Subsequent draws submit it alongside working draws and can invalidate the whole submission. A replacement under trial can also be accepted on the same false success.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: validation-only pipeline error scope
- confidence: likely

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
