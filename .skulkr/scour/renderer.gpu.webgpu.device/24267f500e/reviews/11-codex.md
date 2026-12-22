## A large canvas can render successfully but read back transparent pixels
- where: packages/renderer/src/gpu/webgpu/requestRendererDevice.ts:36 (open)
- scenario: On an adapter exposing a 16384-pixel texture limit, render a 10240 × 10240 backing canvas, such as a 5120 × 5120 canvas at 2× DPR, then capture the full canvas through readCanvasPixels. Device creation requests the larger texture limit while leaving maxBufferSize at its 256 MiB default. Readback creates one staging buffer of 400 MiB, so buffer validation fails and the map failure returns an all-zero image instead of the rendered pixels.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: staging allocation exceeds the device's buffer limit
- confidence: likely

## A documented scalar texture name also creates a phantom sampler array
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:174 (collectTextureArrays)
- scenario: Register a WGSL material following the README naming convention with independent textures named u_tex and u_tex_1, each with its own _sampler. After uniform lookup, array('u_tex') reports a two-element sampler array and setTexture('u_tex', texture, 1) changes the independent u_tex_1 binding. The scalar u_tex should have no array metadata and an index of 1 should be rejected.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslNames.ts
- size: function
- cause: numeric suffixes claim array membership despite a scalar binding of the same base name
- confidence: sure

## A WebGPU texture setter writes names excluded by uniform lookup
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:300 (setTexture)
- scenario: Create a WGSL program declaring u_tex, call lookupUniforms with only its numeric uniforms, then call setTexture('u_tex', texture). The WGSL program binds and samples texture even though has('u_tex') is false. The GpuProgram contract says every setter ignores names left out of lookup, so the sampler should still read the dummy texture.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.test.ts
- size: line
- cause: missing lookup guard in the texture setter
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

<!-- done: 3 findings, files read: 10 -->
