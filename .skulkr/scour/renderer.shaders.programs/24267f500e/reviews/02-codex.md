## Failed shader sources remain cached after their registrations are released
- where: packages/renderer/src/shaders/CustomPrograms.ts:140 (ensure)
- scenario: A shader editor registers a preview under a fresh ID, draws a source with a compile error, then releases the registration. Each failed preview leaves the ID and source strings in `declined` for the renderer's lifetime. Refresh walks only successfully compiled IDs, and even its drop path leaves failed replacements in `declined`. Repeating this with distinct preview IDs grows the cache without bound.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed-source cache does not track source release
- confidence: sure

## The custom shader contract forbids the fragment declaration needed to read the view matrix
- where: packages/renderer/src/shaders/customPrelude.ts:75 (CUSTOM_KIT_UNIFORMS)
- scenario: A fragment author follows the prelude contract and reads `u_view` to make an effect respond to zoom. GLSL requires a declaration in the fragment stage and the kit does not prepend one. Following the instruction against redeclaration makes the shader fail to compile. The same contradiction applies to the documented `mod(u_worldOrigin, P) + v_worldLocal` example. Authors need to declare these uniforms in the stage where they read them and leave their values to the kit.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: line
- cause: kit ownership of uniform values confused with declaration ownership
- confidence: sure

## Batched image mip selection uses implicit derivatives inside a slot-dependent branch
- where: packages/renderer/src/shaders/batchFill.ts:271 (batchFragSrc)
- scenario: Draw adjacent small images from different textures in one mipmapped batch. A fragment quad can straddle the texture-slot boundary. Flat interpolation only makes the slot constant within each primitive, so the sampler tree can diverge across lanes at that boundary. Implicit derivatives there are undefined and can pick the wrong mip level. Compute the UV gradients before branching and pass them explicitly to the image fetches.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: implicit derivatives in non-uniform control flow
- confidence: likely

## Conditional array sizes can be underestimated even when every expression is supported
- where: packages/renderer/src/shaders/extractUniformNames.ts:68 (scanUniforms)
- scenario: A shader chooses `RESERVED` as 1 or 3 via a preprocessor branch and declares `uniform vec4 colors[4 - RESERVED];`. When the active branch sets 1, three elements are valid. The scanner substitutes the maximum definition, 3, and only looks up slot 0. Per-slot writes to slots 1 and 2 disappear and a three-element bulk upload exceeds the scanner's recorded size.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts
- size: design
- cause: maximizing operands before evaluating a nonmonotone expression
- confidence: sure

## Conditional array element types can select the wrong uniform upload
- where: packages/renderer/src/shaders/extractUniformNames.ts:236 (expand)
- scenario: A shader declares `uniform vec4 stops[4];` in one branch and `uniform ivec4 stops[4];` in the other, with the integer branch active. The scanner keeps the first declaration at equal lengths. A documented bulk write to `stops` uses the float upload for the linked integer location, which WebGL rejects.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: array metadata comes from an arbitrary conditional declaration
- confidence: sure

## Negative named constants make valid positive array sizes disappear
- where: packages/renderer/src/shaders/extractUniformNames.ts:103 (recordConstInt)
- scenario: A shader uses `const int FIRST = -2, LAST = 2;` and `uniform float weights[LAST - FIRST + 1];` for a five-tap filter. The integer evaluator rejects negative final values when recording constants, so FIRST is missing when resolving the positive size. Neither per-element writes nor the documented bulk write reaches the linked uniform.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts
- size: function
- cause: the array-length constraint is applied to intermediate constants
- confidence: sure

## Macro aliases for uniform names cause writes to the linked names to be skipped
- where: packages/renderer/src/shaders/extractUniformNames.ts:134 (uniformDeclaration)
- scenario: A reusable fragment snippet declares `uniform vec4 COLOR_UNIFORM;` after its including source sets `#define COLOR_UNIFORM u_tint`. The linked program exposes `u_tint`, but the scan looks up `COLOR_UNIFORM` and never records the location that the command's `u_tint` write needs. The shader keeps the zero tint.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/glslSource.ts
- size: design
- cause: macro bodies are used only for sizing and never expanded in declarations
- confidence: sure

## Uniform array sizing evaluates macro bodies before their surrounding operators
- where: packages/renderer/src/shaders/extractUniformNames.ts:72 (scanUniforms)
- scenario: With `#define TAP_COUNT 1 + 3` and `uniform float weights[2 * TAP_COUNT];`, GLSL substitutes tokens and declares five slots. The scanner treats the macro as the integer 4 and records eight slots, allowing a documented whole-array upload to exceed the actual declared size. For `weights[TAP_COUNT * 2]` with `#define TAP_COUNT 3 + 1`, the same discrepancy is eight versus five.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/glslSource.ts
- size: design
- cause: numeric macro substitution changes operator precedence
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/extractUniformNames.ts

<!-- done: 8 findings, files read: 6 -->
