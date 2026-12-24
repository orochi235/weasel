## Released failing shader sources remain in the renderer's decline cache
- where: packages/renderer/src/shaders/CustomPrograms.ts:101 (refresh)
- scenario: A shader editor registers a preview under a new ID, tries to draw a GLSL source with an error, and releases the preview registration. Each failed first draw records the full source in declined, but refresh only walks successfully compiled IDs. Repeating this with new preview IDs grows the cache until renderer disposal. Released sources should become collectible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: decline cache omitted from release sweep
- confidence: sure

## Uniform scanning misses declarations that use common GLSL macros
- where: packages/renderer/src/shaders/extractUniformNames.ts:82 (scanUniforms)
- scenario: A registered GLSL shader uses `#define COLOR_UNIFORM uniform vec4` followed by `COLOR_UNIFORM u_tint;` and reads u_tint in main. The compiler sees a live uniform, but the scanner only matches a literal uniform token after discarding directives. An ordinary ShaderCmd tint write cannot find the uniform and leaves it at zero.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts
- size: design
- cause: declarations scanned before macro expansion
- confidence: sure

## Batched mipmapped images sample with undefined derivatives at texture-slot boundaries
- where: packages/renderer/src/shaders/batchFill.ts:271 (batchFragSrc)
- scenario: Draw neighboring minified images with mipmaps in a single WebGL batch. A derivative quad at their boundary can take different sampler-tree arms because the flat slot is constant per primitive, while a derivative quad can span different primitives. Computing the coordinates before the tree does not make the implicit derivatives of texture() defined inside its divergent arms. The sample can pick the wrong mip level, with seams or aliasing at the boundary. The WGSL counterpart computes explicit gradients outside the tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: implicit LOD inside slot-dependent branches
- confidence: likely

## Conditional array sizes can lose active uniform slots even with supported arithmetic
- where: packages/renderer/src/shaders/extractUniformNames.ts:68 (scanUniforms)
- scenario: A shader selects NCOLS as either 2 or 4 with preprocessor branches and declares uniform float u_weights[6 - NCOLS]. When the 2-column branch is enabled, GL links four weights. The scanner substitutes only the largest NCOLS value, 4, and records two slots. A ShaderCmd writing u_weights[2] or u_weights[3] loses those writes even when the shader reads both slots.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts
- size: design
- cause: maximizing operands before evaluating the complete expression
- confidence: sure

## An inactive branch can supply the wrong element type for a uniform array
- where: packages/renderer/src/shaders/extractUniformNames.ts:235 (expand)
- scenario: A shader uses an #ifdef to switch u_offsets between vec2[4] and float[4], with the float declaration first in source and the vec2 branch enabled. Both branches are scanned and the first equal-length declaration wins. GL links vectors but the renderer records float metadata for a whole-array ShaderCmd write, so a valid vector-array update cannot use the linked type.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts, packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: array metadata guessed from inactive declarations
- confidence: sure

## A retained layer can stay blank after its shader first compiles successfully
- where: packages/renderer/src/shaders/CustomPrograms.ts:79 (install)
- scenario: Draw and retain a layer containing a ShaderCmd whose registered GLSL fails compilation. The skipped command leaves a retained surface without the shader. Replace the source with valid GLSL and explicitly precompile it through the renderer. The installation has no previous compiled program and leaves epoch unchanged, so an unchanged retained command list can reuse the surface without its now-drawable shader.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cache invalidation only on replacement of a compiled handle
- confidence: sure

## The custom shader prelude tells fragment authors to omit required uniform declarations
- where: packages/renderer/src/shaders/customPrelude.ts:75 (CUSTOM_KIT_UNIFORMS)
- scenario: A fragment author uses u_bounds to scale a pattern and follows the instruction that consumers must not redeclare kit uniform names. GLSL compiles the stages separately, so the declaration in the default vertex stage does not make u_bounds visible in the fragment stage. The fragment fails compilation until it declares uniform vec4 u_bounds itself.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uniform ownership confused with declaration scope
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/extractUniformNames.ts

<!-- done: 7 findings, files read: 6 -->
