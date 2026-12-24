## Repeated disposal can unconfigure a replacement renderer's canvas
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:274 (dispose)
- scenario: Open a device wrapper with openWebGPU, dispose it, then open a replacement on the same canvas. Disposing the first wrapper again unconfigures the shared context and removes the replacement's claim, so the replacement cannot present and a third wrapper can acquire its context.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: repeated teardown releases a claim without checking ownership
- confidence: sure

## Retained tiles misplace programs that supply their own WGSL vertex entry point
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:210 (draw)
- scenario: A shader using the README's supported complete WGSL module form draws inside a retained group. draw/retained.ts slides the full-frame viewport to render each tile into scratch. Frame.applyViewport clamps that viewport and computes a clip-space correction, but the complete module has no kit NDC binding and receives no correction. Its output is squeezed into the clipped viewport and can be repeated across tiles instead of aligning with the direct draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/draw/retained.ts
- size: design
- cause: viewport emulation depends on a vertex stage supplied by the kit
- confidence: sure

## Texture setters ignore the uniform lookup contract
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:300 (setTexture)
- scenario: A low-level caller creates the documented texture-plus-sampler WGSL program and looks up only its tint uniform. Calling setTexture for the texture still changes the draw from sampling the dummy to sampling the supplied image, even though has reports false and GpuProgram.lookupUniforms says unlisted names are ignored by every setter.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: texture assignment bypasses lookedUpName
- confidence: sure

## Bindings are charged to both shader stages regardless of where they are used
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:371 (layoutEntry)
- scenario: A documented complete WGSL module uses nine distinct texture/sampler pairs for vertex displacement via textureSampleLevel and eight other pairs for fragment shading, in distinct bindings across groups 0 and 1. Each stage is within WebGPU's default limit of sixteen sampled textures and sixteen samplers. The explicit layout marks every pair visible to both stages, so layout creation exceeds both limits and the shader cannot draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: unconditional vertex and fragment visibility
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
