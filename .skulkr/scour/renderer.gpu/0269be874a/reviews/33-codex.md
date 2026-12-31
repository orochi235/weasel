## A negative bracketed sampler index silently drops the texture write
- where: packages/renderer/src/gpu/samplerIndex.ts:10 (samplerSlot)
- scenario: After looking up an active two-element sampler named `u_layers`, a caller interpolates a layer lookup result of `-1` into `setTexture('u_layers[-1]', texture)`. The parser keeps the entire name as the base, so both backends ignore the write and leave the previous texture bound. Passing the same index in `setTexture('u_layers', texture, -1)` throws, as does the positive out-of-range bracketed spelling `u_layers[2]`.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: bracket parser only recognizes unsigned indices
- confidence: sure

## The buffer write contract gives the wrong default length for a nonzero source offset
- where: packages/renderer/src/gpu/types.ts:333 (GpuDevice.writeBuffer)
- scenario: A caller passes a four-element `Float32Array` and a source offset of 1 without a length. Both backends write the final three elements, whereas the interface says the default is all four. The contract should specify the remaining elements, and that a `DataView` range is measured in bytes.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: default range described independently of its start
- confidence: sure

## Bitmap alpha metadata is accepted for sources it cannot describe
- where: packages/renderer/src/gpu/types.ts:296 (GpuTextureData)
- scenario: A caller can describe `ImageData` obtained from `getImageData` as `bitmapAlpha: 'premultiplied'`, or retain that field when replacing an `ImageBitmap` with a canvas. The field is silently ineffective for those sources. WebGL only uses it to decide whether to route an actual bitmap through the scratch canvas. The upload type should associate the field with an `ImageBitmap`.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts
- size: design
- cause: bitmap-only metadata shared by every decoded source
- confidence: sure

## A whole WGSL module gets rescaled when its viewport crosses the target edge
- where: packages/renderer/src/gpu/types.ts:124 (GpuPassDesc.viewport)
- scenario: Register a whole WGSL module with the vertex and fragment entry points documented in `docs/guide/content/reference/04-drawing/02-the-renderer.md`. Draw a retained group containing that shader across two scratch tiles. `draw/retained.ts` asks for the same full viewport translated into each tile. The WebGPU backend clamps it to each scratch target, but a whole module is compiled as-is and has no viewport fold unless it explicitly declares and applies the reserved uniform. For example, a vertex at clip-space x=0 lands at the center of each clamped viewport instead of at the center of the shared viewport. The GPU contract gives no condition for that change in projection.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts, docs/guide/content/reference/04-drawing/02-the-renderer.md
- size: design
- cause: viewport clipping requires shader cooperation outside the built-in prelude
- confidence: sure

## The shared program options promise pick output injection on a backend that ignores them
- where: packages/renderer/src/gpu/types.ts:249 (GpuProgramOptions.ids)
- scenario: Create a program from a whole WGSL module with a single color output and pass `{ ids: true }` through the typed `GpuDevice.createProgram` interface. Draw it with `ids: true` on an ID target. WebGPU discards the program options, so the pipeline sees no location-1 output and keeps the old pick IDs. The interface promises injection by default and accepts the explicit option. WGSL injection is provided by the higher-level prelude, so this option should be scoped to GLSL if the device will continue to compile whole WGSL modules as supplied.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: design
- cause: GLSL injection option exposed on the shared device interface
- confidence: sure

## An array inside a single-member uniform wrapper rejects writes of multiple elements
- where: packages/renderer/src/gpu/uniformTypes.ts:55 (checkUniformType)
- scenario: In a whole WGSL module, declare `struct Wrapper { values: array<vec4f, 2> }` and use a `Wrapper` field named `u_pair` in the uniform block. After looking up `u_pair`, pass eight floats to `set('u_pair', 'vec4', data)` to fill both vectors. `wgslUniforms.ts` unwraps the type to `vec4` but sets the array flag using the outer struct, so the shared check throws. The flattened element type and the extent of the flattened write need to describe the same shape.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslUniforms.ts
- size: function
- cause: uniform metadata unwraps the element type but keeps the outer array flag
- confidence: sure

## Files read

packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/resolveTarget.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/scissor.ts
packages/renderer/src/gpu/textureSize.ts
packages/renderer/src/gpu/textureWrite.ts
packages/renderer/src/gpu/types.ts
packages/renderer/src/gpu/uniformTypes.ts
packages/renderer/src/gpu/vertexLayout.ts
packages/renderer/src/gpu/viewport.ts

<!-- done: 6 findings, files read: 12 -->
