## A request made before WebGPU is available caches the unavailable result indefinitely

- where: packages/renderer/src/gpu/webgpu/requestRendererDevice.ts:28 (open)
- scenario: A caller invokes the exported request helper before installing a WebGPU shim in the same realm. The first promise resolves to null, and after the shim exposes navigator.gpu every later request still returns that first promise without consulting the new provider. A failed open should leave the next call free to try again, as the helper documents.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/requestRendererDevice.ts
- size: function
- cause: no-provider exit retains the shared promise
- confidence: sure

## Standalone WGSL draws use the wrong viewport when it straddles a target edge

- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:219 (draw)
- scenario: Register a complete WGSL module with a normal clip-space vertex stage, which the renderer README says is compiled as-is. Draw a centered shape through a viewport with x = -50 and width = 100 on a 100-pixel-wide target. Its center should land at x = 0. Frame.applyViewport clamps the hardware viewport to x = 0 through x = 50, and draw binds the compensating transform only for a shader declaring the kit NDC group. The shape centers at x = 25.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: viewport compensation requires kit vertex code
- confidence: sure

## Draws discard mip chains on attachments their fragment stage cannot write

- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:210 (draw)
- scenario: Generate mipmaps for an ID-enabled target's color texture, then draw a fragment program that outputs only IDs with colorWrite enabled. ensurePipeline disables color writes because location 0 is absent, but draw still drops the color sampling view to level zero. Later minification of the unchanged color texture loses its mip filtering. The same mismatch applies to location 1 when ids is enabled and the shader outputs only color.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
- size: function
- cause: mip invalidation uses requested masks instead of effective masks
- confidence: sure

## Bracketed sampler element names fail to bind their corresponding WGSL textures

- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:209 (textureName)
- scenario: Draw with a dual-language shader whose GLSL declares u_tex[2] and whose WGSL declares u_tex_0 and u_tex_1. Set the command uniform named u_tex[1] to a texture handle. WebGL resolves the bracketed name through samplerSlot. WebGPU accepts the looked-up base name for its lookup gate but searches for a literal u_tex[1] binding, so has returns false and the second texture remains the dummy or its previous value.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: sampler names lack bracketed index resolution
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
