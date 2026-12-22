## Whole-module shaders draw in the wrong position inside retained tiles
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:209 (draw)
- scenario: Register a WGSL shader with its own entry points, as documented in the renderer README, and draw it inside a retained group whose tile is offset from the frame origin. `draw/retained.ts` shifts the full frame viewport by the tile offset. `Frame.applyViewport` clamps that viewport to the tile and computes the correction, but a whole module with no kit NDC binding never applies it. Vertices are mapped into the clamped viewport and the shader is compressed or misplaced in the tile.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport emulation relies on an opt-in vertex transform
- confidence: sure

## A failed device request can hand callers an already-lost device
- where: packages/renderer/src/gpu/webgpu/requestRendererDevice.ts:36 (open)
- scenario: The adapter becomes invalid between `requestAdapter` and `requestDevice`, such as during a GPU restart. WebGPU can fulfill the device request with an already-lost device. The loss reaction clears the shared slot, but the current callers still receive the dead device and select WebGPU instead of falling back. A subsequent request can succeed while a renderer already built on the dead device stays blank.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loss observation invalidates the cache without checking the opening result
- confidence: likely

## A documented texture uniform can overwrite a different texture via the array naming convention
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:214 (textureName)
- scenario: A custom program declares and uses independent `detail_0` and `detail_1` textures, each with its own matching sampler, as allowed by the documented WGSL texture naming rules. If a draw still supplies a registered texture under the old uniform name `detail` after a shader re-registration, `has('detail')` accepts it and `setTexture` writes `detail_0`. GLSL ignores the undeclared `detail` name, and on WGSL the extra uniform can overwrite an explicitly supplied `detail_0`, depending on object entry order.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslNames.ts
- size: design
- cause: numeric suffixes implicitly introduce public sampler names
- confidence: sure

## Nested uniform arrays advertise a smaller flat input than they consume
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:67 (glslType)
- scenario: A custom WGSL shader has a group-1 uniform member `weights: array<array<vec4f, 2>, 2>` and a draw supplies its sixteen components in a Float32Array. Reflection reports `vec4[2]` because it takes the outer count and recursively drops the inner count. `draw/customShader.ts` rejects the valid sixteen numbers against an eight-number limit. Supplying eight numbers passes that check but fills only the first of the two outer entries.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/customShader.ts
- size: design
- cause: recursive array reflection discards inner dimensions
- confidence: sure

## Texture setters write uniforms the caller never looked up
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:300 (setTexture)
- scenario: A caller creating a GpuProgram looks up only the uniforms it intends to set, then calls the same texture-binding code for multiple shader variants. A declared sampler excluded from lookup still receives a texture on WGSL, even though `has` returns false and the GpuProgram contract says that names omitted from lookup are ignored by every setter. The equivalent GL call ignores the assignment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: texture setters bypass the lookup guard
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
