## Sampler lookup grants indexed writes through the base but drops the equivalent bracketed writes
- where: packages/renderer/src/gpu/samplerIndex.ts:17 (samplerLookedUp)
- scenario: Look up an active two-element sampler as `u_layers[0]`, the name WebGL reflection exposes. `setTexture('u_layers', texture, 1)` binds the second slot, while `setTexture('u_layers[1]', texture)` silently leaves it unchanged and `has('u_layers[1]')` answers false. The two calls name the same binding. The samplerNames tests exercise and confirm both sides of this discrepancy.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/samplerNames.test.ts
- size: function
- cause: lookup authorization precedes slot canonicalization
- confidence: sure

## A single-member uniform wrapper loses array semantics during write validation
- where: packages/renderer/src/gpu/types.ts:208 (GpuProgram.set)
- scenario: In a WGSL uniform block, give a field `weights` the type `struct Weights { values: array<vec4f, 2> }`. Look up `weights` and write two packed vec4s with `set('weights', 'vec4', new Float32Array(8))`. The contract accepts a one-member wrapper by its element type. Reflection finds the vec4 element, but labels the struct non-array, so `checkUniformType` throws before the writer can reach either element. Writing through `weights.values` succeeds.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslUniforms.ts
- size: function
- cause: array detection stops at the wrapper
- confidence: sure

## The canvas read contract promises frame pixels after WebGL can discard them
- where: packages/renderer/src/gpu/types.ts:380 (GpuDevice.readCanvas)
- scenario: Draw using a WebGL context created with the default `preserveDrawingBuffer: false`, then read a screenshot after presentation. The API describes the result as the pixels the last frame left. `WebGLDevice.readCanvasSync` explicitly warns that this call returns transparent black after presentation, and the async method delegates to it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readback contract omits buffer preservation requirement
- confidence: sure

## The index restart guard misses a Uint16Array created in another window
- where: packages/renderer/src/gpu/bufferWrite.ts:23 (checkIndices)
- scenario: A host drawing a mesh loaded by a same-origin iframe passes the iframe's `Uint16Array([65534, 65535, 0])` to `createBuffer('index', ...)` and creates uint16 geometry. This is the typed array covered by the documented restart check, but its constructor comes from the iframe. The local `instanceof Uint16Array` test skips it, so WebGL drops the triangle at the restart value and WebGPU reads vertex 65535. The documented guard should reject the upload on both.
- evidence: read
- severity: low
- fix:
- size: line
- cause: realm-specific typed array detection
- confidence: sure

## A program source can specify neither shader language
- where: packages/renderer/src/gpu/types.ts:242 (GpuProgramSource)
- scenario: A caller builds a source object from optional GLSL and WGSL strings and hands it to `createProgram`. When both are omitted, the object still satisfies the declared source type. Both concrete devices immediately throw for a missing language, so this shape cannot create a program anywhere. The type can require at least one of the two shader sources.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independently optional shader source fields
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

<!-- done: 5 findings, files read: 12 -->
