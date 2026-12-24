## Released failed programs keep their shader sources in each renderer
- where: packages/renderer/src/shaders/CustomPrograms.ts:99 (refresh)
- scenario: Repeatedly preview a broken custom shader under a new registration ID, then release each registration while keeping the renderer alive. First-use failures enter declined without entering sources, so refresh never removes them. A failed replacement also survives drop when its ID is released. The renderer keeps the old source strings until disposal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the release sweep misses declined entries
- confidence: sure

## The kit uniform comment forbids a declaration fragment shaders need
- where: packages/renderer/src/shaders/customPrelude.ts:75 (CUSTOM_KIT_UNIFORMS)
- scenario: A shader author follows the instruction against redeclaration and reads u_worldOrigin to anchor a periodic pattern, as recommended by the same prelude. The fragment stage fails to compile because the vertex declaration is scoped to the vertex stage. A matching fragment declaration is needed and receives the kit value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stage-local declarations confused with ownership of the uniform value
- confidence: sure

## Preprocessor aliases can hide otherwise active uniforms
- where: packages/renderer/src/shaders/extractUniformNames.ts:65 (scanUniforms)
- scenario: A custom shader shares a uniform spelling between declarations and helpers with `#define TINT u_tint`, declares `uniform vec4 TINT;`, and passes u_tint in its draw command. The compiler exposes u_tint, but the scanner only looks up TINT, so the caller's color is never written.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts
- size: design
- cause: macros are resolved only in array sizes
- confidence: sure

## Inactive GLSL branches can dictate the active uniform array's element type
- where: packages/renderer/src/shaders/extractUniformNames.ts:236 (expand)
- scenario: A shader has an inactive quality branch declaring vec4 u_taps[4] before its active branch declaring float u_taps[4]. Passing four floats as u_taps is valid for the linked shader, but the scanner keeps vec4 on the size tie and the draw issues a vec4 write to a float array. WebGL rejects the write and the taps stay at their previous values.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: array upload metadata comes from declarations in inactive branches
- confidence: sure

## Taking the largest macro value can undercount the active array
- where: packages/renderer/src/shaders/extractUniformNames.ts:68 (scanUniforms)
- scenario: Two quality branches define RESERVED as 2 or 4 and the shader declares float u_taps[8 - RESERVED]. On the RESERVED=2 variant, giving all six values throws in development and skips the upload otherwise. The scanner substitutes 4 before subtracting, so it discovers only four slots even though the driver linked six.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: taking the maximum before evaluating a nonmonotonic size expression
- confidence: sure

## A function-local struct can add the wrong layout to a global uniform type
- where: packages/renderer/src/shaders/extractUniformNames.ts:84 (scanUniforms)
- scenario: A shader has a global struct Params containing float weights[2], a helper with a local struct Params containing vec2 weights[4], and then a global uniform Params u_params. The scanner merges the helper's struct into the global one and records u_params.weights as vec2[4]. The draw writes the valid two-float payload with the vec2 setter and WebGL rejects it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: local struct definitions are recorded in the global type table
- confidence: sure

## Batched mipmapped images select mip levels inside varying control flow
- where: packages/renderer/src/shaders/batchFill.ts:271 (batchFragSrc)
- scenario: Draw adjacent minified bitmaps in different slots in the same run, as drawImage can after building their mipmaps. The slot tree takes different branches according to a per-primitive input and calls texture inside each leaf. GLSL does not guarantee the implicit derivatives used there, so an implementation can choose incorrect mip levels, especially at primitive boundaries. Computing the gradients before the branches and passing them to the fetch would preserve mip selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: implicit texture derivatives are taken inside slot-dependent control flow
- confidence: likely

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/extractUniformNames.ts

<!-- done: 7 findings, files read: 6 -->
