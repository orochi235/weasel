## Released shader IDs leave failed sources in the renderer's cache
- where: packages/renderer/src/shaders/CustomPrograms.ts:140 (ensure)
- scenario: A long-lived WebGL renderer displays a WGSL-only shader registered by a temporary plugin, then the plugin releases its source. Repeating with fresh IDs leaves one source and ID per failure in declined until renderer disposal or context restoration. refresh only walks successfully compiled sources, and ensure's missing-source branch also leaves the entry behind.
- evidence: read
- severity: medium
- size: function
- cause: negative cache has no release path
- confidence: sure

## The documented GLSL world-origin expression needs a declaration the prelude tells callers to omit
- where: packages/renderer/src/shaders/customPrelude.ts:77 (CUSTOM_KIT_UNIFORMS)
- scenario: A fragment shader follows the periodic pattern recipe and reads mod(u_worldOrigin, P) + v_worldLocal. Following the instruction against redeclaring kit-managed uniforms leaves u_worldOrigin undeclared in the fragment stage and compilation fails. The fragment stage needs its own matching highp uniform declaration.
- evidence: read
- severity: medium
- size: line
- cause: documentation confuses kit-managed values with stage-local declarations
- confidence: sure

## Batched WebGL texture sampling depends on undefined implicit derivatives at slot boundaries
- where: packages/renderer/src/shaders/batchFill.ts:271 (batchFragSrc)
- scenario: Adjacent minified image quads using different bitmap slots share a run and meet within a derivative group. A flat slot is constant per primitive but can differ across the group, so implicit texture derivatives inside the slot tree lack the GLSL uniform-flow guarantee and can pick the wrong mip level. The WGSL batch computes gradients before branching and passes them to the sample.
- evidence: read
- severity: medium
- size: function
- cause: implicit derivatives inside a varying-controlled branch
- confidence: likely

## Array size scanning treats GLSL macro bodies as parenthesized values
- where: packages/renderer/src/shaders/extractUniformNames.ts:71 (scanUniforms)
- scenario: A registered shader defines N as 4 - 1 and declares uniform float weights[2 * N]. GLSL expands the expression to 2 * 4 - 1 and has seven slots. The scanner evaluates N to 3 first and records six slots. A per-slot write to weights[6] is skipped and a whole-array write with seven entries exceeds the recorded size.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts
- size: design
- cause: macro values substituted after evaluation
- confidence: sure

## An inactive uniform declaration can select the upload type for the active array
- where: packages/renderer/src/shaders/extractUniformNames.ts:235 (expand)
- scenario: A shader uses conditional GLSL declarations for a parameter table, with four vec2 entries in a disabled branch and two float entries in the compiled branch. A whole-array write of two numbers finds the real slot-zero location but uses the disabled branch's vec2 metadata, issuing a vector upload against a scalar array and leaving the weights unchanged.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts, packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: array type chosen by largest declaration across branches
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/extractUniformNames.ts

<!-- done: 5 findings, files read: 6 -->
