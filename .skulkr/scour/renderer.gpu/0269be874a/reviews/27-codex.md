## A resolve that copies no pixels disables the destination's mipmaps on WebGL
- where: packages/renderer/src/gpu/resolveTarget.ts:3 (checkResolveTarget)
- scenario: Generate mipmaps for a 64×64 destination and resolve an 8×8 tile into it at x=64, y=0. WebGL clips the entire blit but still drops the destination's mipmaps, changing how its untouched pixels sample when minified. WebGPU exits before dropping them. A fully clipped copy should leave sampling unchanged.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: resolve does not share an empty-intersection check
- confidence: sure

## A same-size upload to a zero-width target attachment is accepted only on WebGPU
- where: packages/renderer/src/gpu/textureWrite.ts:36 (checkAttachmentWrite)
- scenario: Create a single-sampled 0×64 target while sizing an offscreen surface, then use its color texture and target dimensions to replace its whole image with packed empty data. WebGPU accepts the logical 0×64 size and performs an empty upload. WebGL throws because its attachment record holds the 1×64 backing size even though its target reports 0×64. The same logical dimensions should be accepted consistently.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: attachment validation compares backing dimensions on one backend and logical dimensions on the other
- confidence: sure

## A sampler array element can be writable while `has` says it was never looked up
- where: packages/renderer/src/gpu/types.ts:188 (GpuProgram.has)
- scenario: Register a two-element `u_a` with `lookupUniformArrays` and use both elements in the shader. On a non-reflecting GL program, `setTexture('u_a[1]', texture)` updates the second unit through the array's base, but `has('u_a[1]')` returns false because the lookup only recorded `u_a`. WGSL answers true for the equivalent numbered texture bindings. A caller guarding its texture write with `has` skips it only on GL.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: GL sampler writes resolve bracketed names through the array base while presence checks use exact map keys
- confidence: sure

## Mutating a previously submitted scissor can leave stale mipmaps after a WebGL draw
- where: packages/renderer/src/gpu/scissor.ts:15 (scissorIsEmpty)
- scenario: Begin a pass over a mipmapped color attachment with a nonempty mutable rectangle as its scissor. Reuse that rectangle for the next pass by setting its width to zero before drawing in the current pass. WebGL still draws through the nonempty scissor submitted to GL, but its mip invalidation reads the mutated rectangle and leaves the old levels active. WebGPU snapshots the rectangle and invalidates the levels when it draws.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: function
- cause: GL mip invalidation keeps the caller's rectangle by reference while the actual GPU state is a snapshot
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

<!-- done: 4 findings, files read: 11 -->
