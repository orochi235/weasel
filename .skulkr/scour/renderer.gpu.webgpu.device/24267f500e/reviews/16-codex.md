## Retrying after the GPU API becomes available still returns null
- where: packages/renderer/src/gpu/webgpu/requestRendererDevice.ts:28 (open)
- scenario: A host calls requestRendererDevice before installing its WebGPU implementation, then retries after installing it. The first no-API response stays in shared and every retry returns it. The no-adapter path already clears the attempt so a retry can discover a GPU.
- evidence: read
- severity: low
- size: line
- cause: cached no-API result
- confidence: sure

## A draw can discard mip levels from an attachment the shader leaves alone
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:210 (draw)
- scenario: Generate mipmaps on a color target, then draw into its stencil with a fragment entry that has no color output at location 0 and with colorWrite enabled. The pipeline sets attachment 0's write mask to zero, but draw still drops its mip chain. A subsequent minified sample uses level zero even though the attachment's pixels never changed. The same mismatch applies to location 1 and the ids flag.
- evidence: read
- severity: medium
- size: line
- cause: mip invalidation ignores effective write masks
- confidence: sure

## A scissored clear with no covered pixels drops valid mipmaps
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:136 (begin)
- scenario: Begin a color-clearing pass on a mipmapped target with a zero-width scissor. The utility draw covers no pixels once the scissor is applied, but begin invalidates the color and ID mip chains anyway, so later minified draws sample level zero despite the clear leaving every pixel intact.
- evidence: read
- severity: low
- size: function
- cause: clear invalidation ignores empty scissor
- confidence: sure

## Clamping a viewport rescales draws from whole WGSL modules
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:191 (applyViewport)
- scenario: A caller supplies a whole WGSL module with its own vertex entry as documented in registerProgram.ts, then draws through the GPU pass API with a viewport from x = -50 to x = 50 on a 100-pixel target. A vertex at clip-space x = 0 should appear at x = 0. The clamped hardware viewport instead places it at x = 25 because no group-2 fold is applied to the module's position.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport correction depends on shader opt-in
- confidence: sure

## Indexed sampler uniform names work in WebGL but leave the WGSL texture unset
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:209 (textureName)
- scenario: Bind a texture to u_a[0] as the WebGLDevice test does, with the corresponding WGSL declarations u_a_0 and u_a_1. WebGL parses the bracketed name and binds the first texture. WgpuProgram accepts the lookup through lookedUpName but neither has nor setTexture resolves u_a[0], so the custom shader uniform path warns and the draw samples the dummy texture.
- evidence: read
- severity: medium
- size: function
- cause: sampler name lookup omits bracket syntax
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
