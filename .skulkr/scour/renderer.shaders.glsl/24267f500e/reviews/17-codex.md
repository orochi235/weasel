## Nested GLSL macros can hide a raw fragment-position read from retained layers

- where: packages/renderer/src/shaders/glslSource.ts:207 (expandedGlsl)
- scenario: Register a GLSL fragment with `#define PIXEL gl_FragCoord.xy` and `#define SAMPLE() PIXEL` and use `SAMPLE()` to position a screen-space checkerboard. The scanner checks the unexpanded body of `SAMPLE` and keeps the call as written, so `glslRawFragPosition` sees no raw read. A retained layer can then draw the checkerboard into an offset surface, shifting its phase relative to the canvas instead of drawing it straight through.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: Function-like macro bodies are checked without following their macro references.
- confidence: sure

## Function-like macros in GLSL conditionals disable shader wrapping

- where: packages/renderer/src/shaders/glslSource.ts:68 (expand)
- scenario: Register a GLSL fragment with one ordinary color output and `#define ENABLED(x) ((x) != 0)`, then select a color with `#if ENABLED(1)` inside `main`. The driver can compile it, but the scanner substitutes an unknown token for the call and abandons the scan. Both kit color and ID wrappers are skipped, so the shader ignores its group's color/opacity on the direct draw path and supplies no picking ID.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: The conditional evaluator cannot expand function-like macros.
- confidence: sure

## A scoped macro for a fragment output can make the wrapped shader fail to compile

- where: packages/renderer/src/shaders/idOutput.ts:70 (wrappableFrag)
- scenario: Register GLSL that defines `#define FRAG_COLOR outColor`, declares `out vec4 FRAG_COLOR;`, assigns `FRAG_COLOR` in `main`, and ends by undefining the macro. The original shader is valid, but the scanner records the token `FRAG_COLOR` as the output name. The kit appends a wrapper that references it after the undefinition, so the custom shader fails to compile and draws nothing in ordinary frames.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/kitColor.ts
- size: function
- cause: The wrapper references an unexpanded declaration token outside its macro scope.
- confidence: sure

## The WGSL registration contract says an extra vertex stage is ignored, but compilation rejects it

- where: packages/renderer/src/shaders/registerProgram.ts:72 (ProgramSource)
- scenario: Follow the documented whole-module form with a WGSL `frag` that defines both entry points and a `vert` field carried over from a previous split-stage registration. The object typechecks and the comment says that `vert` is ignored. `wholeWgslModule` throws when it is present, so WebGPU draws nothing on first use.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The public comment contradicts the compiler's whole-module validation.
- confidence: sure

## Conic gradients evaluate an undefined GLSL angle on the vertical axis

- where: packages/renderer/src/shaders/gradFill.ts:58 (GRAD_PAINT_GLSL shadePaint)
- scenario: Fill atlas text with a conic gradient and place the gradient center's x coordinate on a device-pixel center inside an inked glyph. The mask shader calls `shadePaint` there with `world.x == 0`. GLSL ES leaves the two-argument `atan` result undefined at zero x, so the vertical column can sample the wrong gradient color instead of using the positive or negative quarter turn above or below the center. The corresponding batched GLSL calculation has the same problem on its rotated axis.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/batchFill.ts
- size: function
- cause: The conic angle calculation leaves its zero-x case to the GLSL built-in.
- confidence: likely

## Files read

packages/renderer/src/shaders/glslSource.ts
packages/renderer/src/shaders/glyphCell.ts
packages/renderer/src/shaders/glyphLayer.ts
packages/renderer/src/shaders/glyphPaint.ts
packages/renderer/src/shaders/gradFill.ts
packages/renderer/src/shaders/hullCoverage.ts
packages/renderer/src/shaders/idOutput.ts
packages/renderer/src/shaders/kitColor.ts
packages/renderer/src/shaders/kitUniforms.ts
packages/renderer/src/shaders/pathFill.ts
packages/renderer/src/shaders/patternFill.ts
packages/renderer/src/shaders/registerProgram.ts
packages/renderer/src/shaders/straightRgb.ts
packages/renderer/src/shaders/trimmedRibbon.ts

<!-- done: 5 findings, files read: 14 -->
