## Released shader registrations stay retained after a failed compile
- where: packages/renderer/src/shaders/CustomPrograms.ts:100 (refresh)
- scenario: A long-lived renderer draws a series of shader previews with distinct IDs and invalid GLSL, or with WGSL-only sources on WebGL. Each first draw records the source in declined. Release each registration and stop drawing it. Refresh visits only successfully compiled IDs, so the renderer retains every rejected ID and source until restore or disposal. A failed replacement also survives drop when the original program is released.
- evidence: read
- severity: medium
- size: function
- cause: rejection cache has no release cleanup
- confidence: sure

## Batched mipmapped images sample with undefined implicit derivatives
- where: packages/renderer/src/shaders/batchFill.ts:270 (batchFragSrc)
- scenario: Draw adjacent minified images with different texture slots in a WebGL batch. Flat slot interpolation keeps each primitive on one branch, but neighboring fragment invocations can take different branches. The texture calls inside the slot tree use implicit gradients in non-uniform control flow, so mip selection near texture-slot boundaries is undefined. Computing the UV before branching alone does not give the fetch valid gradients.
- evidence: read
- severity: medium
- size: function
- cause: implicit LOD inside a varying sampler branch
- confidence: likely

## A corrected shader can stay invisible inside a retained group
- where: packages/renderer/src/shaders/CustomPrograms.ts:100 (refresh)
- scenario: Render a retained group containing a default-vertex GLSL shader with a compile error and no gl_FragCoord use. The group caches the result with the shader omitted. Replace the registered source with a valid fragment shader and render the same commands. The failed ID exists only in declined, so refresh skips it and leaves the program epoch unchanged. The retained group can replay the cached result without calling ensure, although a direct draw would compile the corrected source.
- evidence: read
- severity: medium
- size: function
- cause: epoch ignores source changes for programs that failed their first compile
- confidence: likely

## Uniform array sizes change when a macro body is evaluated before substitution
- where: packages/renderer/src/shaders/extractUniformNames.ts:68 (scanUniforms)
- scenario: A GLSL registration has `#define CHANNELS 2 + 2` and `uniform float u_weights[8 / CHANNELS];`. GLSL substitutes the tokens and declares six weights because `8 / 2 + 2` equals six. The scanner evaluates the macro to four first and records two slots. Setting the six weights through the documented bare-name array API is rejected, and per-slot writes beyond index 1 are also missed.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/glslSource.ts
- size: design
- cause: macro identifiers resolved as scalar constants
- confidence: sure

## Dead preprocessor branches can dictate the array upload type
- where: packages/renderer/src/shaders/extractUniformNames.ts:235 (expand)
- scenario: A reusable shader selects `uniform vec4 u_params[4];` under a disabled feature flag and `uniform vec2 u_params[4];` in the active fallback. Both declarations are scanned and the first wins the equal-size tie. Writing eight floats through the documented bare-name array API selects a vec4 upload against a vec2 uniform, so WebGL rejects the write.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: unlinked declaration type chosen without checking the active uniform
- confidence: sure

## An inactive declaration in the fragment shader can overwrite an active vertex array
- where: packages/renderer/src/shaders/CustomPrograms.ts:29 (compileCustomProgram)
- scenario: A custom vertex shader reads all four elements of `uniform vec2 u_offsets[4];`. The fragment source contains a commented-out configuration implemented with `#if 0` around `uniform vec2 u_offsets[2];`. The linked program accepts four elements, but the fragment scanner's entry wins the map merge. The documented bare-name upload of eight floats is refused because the renderer records a two-element limit.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: stage maps merged by name before checking linked metadata
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/extractUniformNames.ts

<!-- done: 6 findings, files read: 6 -->
