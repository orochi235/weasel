## Function-like macros can hide raw framebuffer coordinates from retained-layer detection

- where: packages/renderer/src/shaders/glslSource.ts:205 (expandedGlsl)
- scenario: Register a fragment shader with `#define PIXEL gl_FragCoord` and `#define X(p) ((p).x)`, and color it using `X(PIXEL)`. The macro body and the argument tokens contain no literal position name, so the scanner copies `X(PIXEL)` verbatim. The retained-layer check sees no position read and allows the layer into an offscreen surface. The driver expands the call to a raw framebuffer x read, so the color changes when the surface has a different origin. The layer should draw straight through.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts if the conservative fallback lives at the caller
- size: function
- cause: function-like macro checks skip expansion of arguments and replacement tokens
- confidence: sure

## A scoped output-name macro makes a valid fragment shader fail to compile after wrapping

- where: packages/renderer/src/shaders/idOutput.ts:70 (colorOutput)
- scenario: Register a GLSL shader with `#define COLOR fragColor`, followed by `out vec4 COLOR;` and a `main` that assigns to `COLOR`, then clean up with `#undef COLOR` at the end of the source. The driver declares and writes `fragColor`, but the parser records `COLOR`. The kit color and ID wrappers append references to `COLOR.a` after the undef, making the ordinary draw fail to compile. The wrappers should refer to the declared output.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts if identifier expansion is shared there
- size: function
- cause: output name copied from unexpanded source into a different macro scope
- confidence: sure

## Macro-generated fragment declarations silently drop group color and picking

- where: packages/renderer/src/shaders/idOutput.ts:54 (entryPoints), packages/renderer/src/shaders/idOutput.ts:65 (colorOutput)
- scenario: Register a GLSL fragment with `#define ENTRY main`, `#define OUTPUT out`, `OUTPUT vec4 fragColor;`, and `void ENTRY() { fragColor = vec4(1.0); }`. The driver sees the documented single main and single vec4 output. The wrapper sees neither, so under a group with alpha 0.5 and a pick ID the fragment stays opaque and leaves the underlying ID in place. A literal declaration with the same preprocessed GLSL applies the group fade and claims the ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts
- size: design
- cause: declaration detection examines active tokens before macro expansion
- confidence: sure

## An irrelevant extension macro can disable both fragment wrappers

- where: packages/renderer/src/shaders/glslSource.ts:102 (glslInteger)
- scenario: A registered shader puts its one output and main under `#if 1 || defined(GL_EXT_clip_cull_distance)`, as when keeping a feature-enabled override beside an extension gate. The condition is true on every device. The evaluator propagates the unknown extension value through the OR and returns null, so the shader still renders but loses its group opacity and does not write its pick ID.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/idOutput.ts if wrapper eligibility is made independent of irrelevant conditions
- size: function
- cause: unknown operands propagate through already determined logical expressions
- confidence: sure

## Unwrapped custom shaders can have user uniforms overwritten by group setup

- where: packages/renderer/src/shaders/kitColor.ts:55 (setKitColor), packages/renderer/src/shaders/kitUniforms.ts:7 (kitUniform)
- scenario: Draw a registered WebGL fragment with two explicit output locations and a user float uniform named `weasel_fade` that controls its red channel. Omit the uniform on the draw, so it should read zero. The fragment is ineligible for wrapping, but group setup falls back to the bare name and writes 0.5 into the user uniform under a 50%-alpha group. A user float named `weasel_colorDelta` in the same shader instead receives an invalid matrix upload.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts if it distinguishes unwrapped programs when registering kit bindings
- size: design
- cause: lookup equates a missing injected binding with an intentional bare-name binding
- confidence: sure

## Conic gradient sampling is undefined on the vertical line through its center

- where: packages/renderer/src/shaders/gradFill.ts:58 (GRAD_PAINT_GLSL shadePaint)
- scenario: Fill atlas text with a conic gradient centered on a device-pixel column passing through a glyph. Fragments on that column reach the two-argument GLSL `atan` with x equal to zero. GLSL ES leaves those results undefined, including at noncentral pixels where the angle should be exactly +π/2 or −π/2 before the gradient rotation. The whole sampled column can therefore depend on the driver.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/batchFill.ts for the corresponding batched conic calculation
- size: line
- cause: undefined axis input to the GLSL arctangent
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

<!-- done: 6 findings, files read: 14 -->
