## Boolean array uploads truncate fractional true values to false
- where: packages/renderer/src/gpu/uniformTypes.ts:27 (uniformTypeAccepts), packages/renderer/src/gpu/types.ts:215 (GpuProgram.set)
- scenario: A custom GLSL shader uses both entries of a `bool[2]` uniform and the draw supplies `[0.5, 0]`. The scalar boolean path accepts a float and GL interprets 0.5 as true. The array path in `draw/customShader.ts` uses the reflected `bool` type, which `webgl/uniformUpload.ts` sends through `uniform1iv`. The integer conversion truncates 0.5 to zero before GL sees it, so the corresponding array entry is false. Boolean uploads need to preserve the nonzero test across the two paths.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/uniformUpload.ts
- size: function
- cause: integer conversion before boolean conversion
- confidence: sure

## Writing multiple elements through a WGSL wrapper around an array throws
- where: packages/renderer/src/gpu/uniformTypes.ts:55 (checkUniformType), packages/renderer/src/gpu/types.ts:215 (GpuProgram.set)
- scenario: Give a WGSL uniform block a member `u_weights: Weights`, where `Weights` has one member of type `array<vec4f, 2>`. Look up `u_weights` and call `set('u_weights', 'vec4', [1, 2, 3, 4, 5, 6, 7, 8])`. The documented single-member wrapper path recognizes the element as `vec4`, but `wgslUniforms.ts` marks it as a non-array because the outer member is a struct. The write throws even though the block writer supports both elements.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslUniforms.ts
- size: function
- cause: element type unwraps the struct while array detection stops at it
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

<!-- done: 2 findings, files read: 12 -->
