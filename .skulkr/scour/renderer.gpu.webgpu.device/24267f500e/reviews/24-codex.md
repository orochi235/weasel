## A full WGSL module draws into the wrong part of a partially offscreen viewport
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:226 (draw)
- scenario: Register a full WGSL module with its own vertex entry point, as the renderer README allows. Set a target viewport that extends halfway past the left canvas edge and draw a quad with an interpolated horizontal UV. Its visible portion should start at UV 0.5. Frame.applyViewport clamps the viewport and draw applies the compensating bind group only to a module declaring the kit's NDC uniform. The full module stretches its entire UV range across the visible half.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport clipping depends on optional shader participation
- confidence: sure

## Bind-group layouts can exceed a stage's texture limit even when the shader stays within it
- where: packages/renderer/src/gpu/webgpu/wgpuBindings.ts:27 (layoutEntry)
- scenario: On a device with the default limit of 16 sampled textures per stage, register a full WGSL module that reads a height texture in its vertex stage and samples 16 material textures in its fragment stage. Both stages are within their limits. The reflected layout charges all 17 textures to both stages, so pipeline layout creation fails and the shader draws nothing.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: stage visibility is set for both render stages on every binding
- confidence: sure

## A missing vertex attribute can put otherwise valid geometry over the vertex-buffer limit
- where: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts:130 (ensurePipeline)
- scenario: On a device with eight vertex-buffer slots, draw geometry supplying eight attributes in separate streams with a shader that also reads an optional color attribute. The renderer promises to supply the missing attribute's constant. The pipeline adds a ninth vertex buffer for that constant, so the GPU refuses the whole draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: the default attribute always consumes another vertex-buffer slot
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

<!-- done: 3 findings, files read: 11 -->
