## A request made without navigator.gpu caches unavailability permanently
- where: packages/renderer/src/gpu/webgpu/requestRendererDevice.ts:28 (open)
- scenario: Call the exported helper during server-side initialization, then expose WebGPU in the same runtime through a native WebGPU integration. The first promise resolves to null and stays in shared. Even after navigator.gpu becomes available, the helper never asks for an adapter.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: cached early return bypasses invalidation
- confidence: sure

## A direct device wrapper can release another renderer's canvas
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:290 (dispose)
- scenario: The class constructor accepts a configured context directly, as the renderer's GPU tests do. Construct a wrapper that way, then open a renderer on the same context via openWebGPU. The claim succeeds because the direct wrapper never claimed it. Disposing the direct wrapper unconfigures the live renderer's context and deletes its claim, allowing a third renderer to take it.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/openWebGPU.ts, packages/renderer/src/gpu/webgpu/canvasClaims.ts
- size: design
- cause: canvas release is independent of claim ownership
- confidence: sure

## Bracketed sampler setters silently leave WebGPU textures unbound
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:309 (setTexture)
- scenario: Look up a sampler array and bind its first texture with setTexture('u_a[0]', first), as the WebGLDevice sampler-array test does. With the corresponding WebGPU u_a_0 and u_a_1 declarations, lookedUpName accepts the bracketed name but textureName cannot resolve it. The draw samples the dummy texture. The numeric-index spelling binds the real texture.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: sampler lookup omits bracketed element resolution
- confidence: sure

## Sparse WGSL sampler arrays advertise slots that silently discard writes
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:317 (setTexture)
- scenario: A custom shader declares u_layers_0 and u_layers_2 after removing its second texture. Reflection advertises u_layers as a three-element sampler array. Setting its index 1 passes the range check but binds nothing. The reported size should describe writable slots, or reflection should reject a gap so callers can diagnose it.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslNames.ts
- size: design
- cause: highest suffix defines size without requiring contiguous slots
- confidence: sure

## Bind-group layout counts fragment-only textures against vertex-stage limits
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:385 (layoutEntry)
- scenario: On a device exposing the default 16 sampled textures per stage, a custom WGSL vertex function reads one height map and its fragment function reads 16 textures via textureLoad. The shader fits each stage's limit. The kit marks all 17 textures visible in both stages, which makes the pipeline layout invalid and drops the draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: every binding is declared visible to both stages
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
