## Function-like macros can hide raw pixel coordinates from retained-layer analysis

- where: packages/renderer/src/shaders/glslSource.ts:207 (expandedGlsl)
- scenario: A registered shader on the default vertex stage uses `#define COORD gl_FragCoord` and `#define PIXEL(p) ((p).xy)` to share position-reading code, then shades from `PIXEL(COORD)`. The driver reads the current buffer's raw pixel position. The scanner keeps the invocation opaque and sees neither position name in its immediate arguments or body. Retained-layer analysis therefore allows the shader to render into a surface with a different origin, shifting its output.
- evidence: read
- severity: medium
- size: function
- cause: unexpanded names within function-like macro invocations
- confidence: sure

## An unsigned preprocessor condition can make the wrapper rename the inactive entry point

- where: packages/renderer/src/shaders/glslSource.ts:91 (glslInteger)
- scenario: A GLSL ES 3 shader selects between two implementations of its `main` with `#if (~0u >> 31) == 1u`. The driver takes the first branch. The scanner drops the unsigned suffix and uses JavaScript's signed complement and right shift, yielding -1 and selecting the second branch. The wrapper adds another `main` alongside the driver's still-active one and calls a renamed function confined to the inactive branch, breaking compilation of the original valid shader.
- evidence: read
- severity: medium
- size: function
- cause: lost unsigned integer semantics in conditional evaluation
- confidence: likely

## A scoped fragment-output alias leaves the injected wrapper referring to an undeclared name

- where: packages/renderer/src/shaders/idOutput.ts:68 (colorOutput)
- scenario: A registered GLSL fragment uses `#define COLOR fragColor`, declares `out vec4 COLOR;`, assigns `COLOR` in `main`, and closes the alias with `#undef COLOR`. The original source compiles with an output named `fragColor`. Both injected wrappers use the raw declaration token `COLOR` after the undef, where it names no variable, so the registered draw fails to compile.
- evidence: read
- severity: medium
- size: function
- cause: output reference emitted under a different macro environment
- confidence: sure

## An output qualifier supplied by a macro silently disables picking and group color

- where: packages/renderer/src/shaders/idOutput.ts:65 (colorOutput)
- scenario: A custom shader uses `#define FRAG_OUT out` in its GLSL prologue and declares its sole color as `FRAG_OUT vec4 color;`. The shader has one `main` and a single `vec4` output, the shape documented for `GroupDrawCommand.pickId`. It compiles and paints, but the scanner sees no literal `out`, so the draw leaves the old id underneath and also skips the custom program's folded group color and alpha wrapper.
- evidence: read
- severity: medium
- size: function
- cause: output declaration matched before macro expansion
- confidence: sure

## The WebGL fallback can upload a kit matrix into a shader-owned uniform

- where: packages/renderer/src/shaders/kitUniforms.ts:7 (kitUniform)
- scenario: A custom GLSL shader declares two explicit fragment outputs and uses a float named `weasel_colorDelta`, as the single-output collision test also does. The two-output program is intentionally left unwrapped. On an ordinary custom draw, `setKitColor` resolves the missing mapping to the user float and issues a mat4 upload to its location, causing WebGL to record `INVALID_OPERATION` even when the command supplies the correct float value afterward.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/kitColor.ts, packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: unwrapped WebGL uniform treated as an injected uniform
- confidence: sure

## The documented whole-module WGSL vertex override makes the program fail to draw

- where: packages/renderer/src/shaders/registerProgram.ts:71 (ProgramSource)
- scenario: A consumer following the `ProgramSource` comment places a complete WGSL module in `frag` and leaves an existing `vert` setting on the source, relying on the claim that it is ignored. The type accepts both fields, but `wholeWgslModule` explicitly throws for that combination and no program is installed.
- evidence: read
- severity: low
- size: line
- cause: public source documentation disagrees with validation
- confidence: sure

## The registration docs promise an immediate exception for a backend mismatch during lazy drawing

- where: packages/renderer/src/shaders/registerProgram.ts:176 (registerProgram)
- scenario: A consumer registers a GLSL-only shader, then first uses its handle in a draw command on WebGPU. The closing documentation says a missing source for the active backend throws immediately, so the caller can expect to catch the mismatch around drawing. The lazy compile path catches the missing-language error, logs it and skips the command. Only explicit renderer registration throws for that mismatch.
- evidence: read
- severity: low
- size: line
- cause: eager registration failure contract stated without its scope
- confidence: sure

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

<!-- done: 7 findings, files read: 14 -->
