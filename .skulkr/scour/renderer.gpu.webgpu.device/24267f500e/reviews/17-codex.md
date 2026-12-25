## Bracketed sampler element names silently drop texture writes on WebGPU
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:209 (textureName)
- scenario: Look up `u_a` and call `setTexture('u_a[0]', first)` as in the WebGL device test. With `u_a_0` and `u_a_1` declared in WGSL, the lookup gate accepts the bracketed name, but texture resolution tries the whole string as a base and the shader samples its previous binding or the dummy. The same setter binds the first element on WebGL.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/gpu/samplerIndex.ts
- size: function
- cause: missing sampler element name normalization
- confidence: sure

## A numeric uniform array causes sampler index validation for an undeclared sampler
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:316 (setTexture)
- scenario: A registered effect looks up a numeric array such as `u_ripples`. If a caller sets a texture under that name with index 0 on one variant and with a higher index on another, the WebGPU setter quietly ignores the former and throws for the latter when the index exceeds the numeric array length. There is no sampler of that name in either case, so the texture setter should ignore both writes as the GL setter does.
- evidence: read
- severity: low
- size: line
- cause: sampler bounds read from numeric uniform reflection
- confidence: sure

## A whole WGSL module is squeezed into the visible portion of an off-canvas viewport
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:191 (applyViewport)
- scenario: Register a whole WGSL module as shown in the renderer README and draw it to a renderer tile whose viewport extends 20 pixels left of the canvas. A vertex at the center of a 100-pixel viewport should land at canvas x=30. The viewport is clamped to x=0, width=80, and the fold is applied only to programs with the kit's NDC binding, so this module lands at x=40. Geometry scales into the visible portion instead of being cropped.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport clamp compensation requires a kit-only shader binding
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
