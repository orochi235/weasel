## Looking up a scalar sampler through its zero alias only works on WebGPU
- where: packages/renderer/src/gpu/samplerIndex.ts:17 (samplerLookedUp)
- scenario: The scalar `u_tex` in the paired shaders in samplerNames.test.ts accepts `setTexture('u_tex[0]', texture)` after a base-name lookup. Reverse the spelling by looking up only `u_tex[0]` and then binding `u_tex`. WebGPU records the alias verbatim and binds the scalar. A real WebGL driver returns null for the lookup of a subscript on a scalar, so GlProgram drops the alias before the shared helper sees it and the shader samples the unset texture. Normalizing the supported alias consistently at lookup would let both bind it.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: sampler alias normalization happens after native uniform lookup
- confidence: likely

## Fractional resolve coordinates can copy different source texels on the two backends
- where: packages/renderer/src/gpu/resolveTarget.ts:20 (clipResolve)
- scenario: Copy a two-pixel stripe whose pixels are red and blue into an ordinary single-sampled target at x = -0.5, as can occur when converting a placement to device pixels. The helper keeps sx = 0.5 and width = 1.5. WebGL truncates the endpoints and scales source [0, 2) into destination [0, 1). WebGPU truncates the origin and the extent separately and copies the red texel from source [0, 1). The shared resolve operation should choose one set of whole texels or reject the fractional rectangle on both backends.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts
- size: function
- cause: subpixel clipping before backend-specific integer conversion
- confidence: sure

## The shared viewport contract silently rescales whole WGSL modules in clipped passes
- where: packages/renderer/src/gpu/types.ts:124 (GpuPassDesc.viewport)
- scenario: Register a whole WGSL module as shown in the renderer guide, with a vertex entry point returning clip positions directly. Draw in a 100-pixel viewport at x = -50 on a 100-pixel target. Clip-space x = 0 should land at the left edge, as on WebGL. WebGPU sets a 50-pixel viewport at x = 0, and the module has no group-2 viewport fold, so the vertex lands at x = 25. Whole modules can consequently shift or shrink when drawn into retained tiles using a shifted viewport. The pass contract and whole-module entry point need to agree on who applies that transform.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts, docs/guide/content/reference/04-drawing/02-the-renderer.md
- size: design
- cause: clipped viewport compensation is optional in whole modules
- confidence: sure

## An array in a single-member uniform wrapper is validated as a scalar
- where: packages/renderer/src/gpu/uniformTypes.ts:47 (checkUniformType)
- scenario: A whole WGSL module exposes a uniform member `palette` whose type is a struct holding just `colors: array<vec4f, 2>`. Look up `palette` and use the documented single-member flattening to set it as `vec4` with eight numbers. Reflection reports `vec4` but marks the declaration as a non-array because the outer node is a struct. The validator throws instead of writing the two colors, even though the block writer can walk the wrapper and write both elements.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslUniforms.ts
- size: function
- cause: type flattening and array classification use different nesting rules
- confidence: sure

## Looking up a numeric array by its base leaves element writes backend-dependent
- where: packages/renderer/src/gpu/types.ts:194 (GpuProgram.lookupUniforms)
- scenario: Use paired shaders with an active two-element vector uniform array. Call `lookupUniforms(['u_colors'])` and then `set('u_colors[1]', 'vec4', [1, 0, 0, 1])`. WebGPU authorizes the element through the root in lookedUpName and writes the second vector. WebGL looks up only the exact setter name in its location maps and leaves the second vector unchanged. The shared lookup contract needs one rule for whether a base lookup authorizes an element setter.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: root authorization on one backend and exact location lookup on the other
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
