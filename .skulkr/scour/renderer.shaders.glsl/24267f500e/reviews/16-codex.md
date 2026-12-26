## Function-like macros hide raw fragment coordinates from retained-layer eligibility
- where: packages/renderer/src/shaders/glslSource.ts:205 (expandedGlsl)
- scenario: Register a default-vertex GLSL shader with `#define PIXEL gl_FragCoord.xy` and `#define IDENTITY(p) (p)` and use `IDENTITY(PIXEL)` to position a checkerboard. The scanner copies the whole invocation verbatim because neither its raw argument nor the function-like macro body spells either position name. The checker in paintedBounds.ts then sees no position read and retains the shader. In a retained surface with a shifted origin the checkerboard moves, whereas the raw read should force a direct draw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unexpanded function-like macro arguments
- confidence: sure

## A function-like macro can change the precedence of an apparently corrected fragment-position read
- where: packages/renderer/src/shaders/glslSource.ts:206 (expandedGlsl)
- scenario: A tiled checker shader factors its offset scaling into `#define SCALE(x) * (x)` and computes `gl_FragCoord.xy - u_fragOrigin.xy SCALE(2.0)`. The macro follows the swizzle identifier, so the adjacent-token check never sees the origin name. The retained-layer check accepts the text because the token after the correction is SCALE, but GLSL multiplies the origin before subtracting it. A relocated retained draw changes the sampled checker phase and should instead draw directly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: adjacency check ignores position operands with swizzles
- confidence: sure

## An output-name macro scoped to a shader snippet makes a valid shader fail to compile
- where: packages/renderer/src/shaders/idOutput.ts:70 (colorOutput)
- scenario: Register a fragment source assembled from a snippet containing `#define COLOR fragColor`, `out vec4 COLOR;`, `void main() { COLOR = vec4(1.0); }`, and `#undef COLOR` to clean up the snippet's macro. The compiler declares fragColor, but colorOutput gives both wrappers the spelling COLOR. The appended wrapper reads an undeclared identifier, so even the normal color frame loses the program. A wrapper should reference the declaration's expanded name.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: output identifier taken from the unexpanded declaration
- confidence: sure

## Macro-written entry points bypass group color and picking
- where: packages/renderer/src/shaders/idOutput.ts:50 (entryPoints)
- scenario: Register a single-output fragment shader assembled with `#define ENTRY main` and `void ENTRY() { fragColor = vec4(1.0); }`. GLSL compiles it, but entryPoints looks only for a literal main token. A custom shader under a non-isolated half-opacity group paints fully opaque and leaves no pick id. Its expanded entry point should receive both wrappers.
- evidence: read
- severity: low
- fix:
- size: design
- cause: entry-point recognition ignores macro aliases
- confidence: sure

## Custom program registration documents a first-draw throw that is caught
- where: packages/renderer/src/shaders/registerProgram.ts:176 (registerProgram)
- scenario: Register a WGSL-only source and submit its handle to a WebGL renderer without precompiling it. CustomPrograms.compileFirst catches MissingSourceError, logs it and skips the command. The final sentence of the registration docs says the missing backend source throws immediately, so a caller using try/catch around first render will miss the failure. The docs should specify that the synchronous throw is from explicit renderer registration. An unregistered handle on first draw also warns and skips.
- evidence: read
- severity: low
- fix:
- size: line
- cause: eagerly compiled and lazy-draw behavior described as one
- confidence: sure

## A custom shader can receive group values in its own uniforms when the wrapper declines it
- where: packages/renderer/src/shaders/kitUniforms.ts:7 (kitUniform)
- scenario: Register a GLSL shader with two explicitly located outputs and a float uniform named `weasel_fade` used to control its own color. Draw it without supplying that uniform inside a half-opacity group. The wrapper intentionally declines two outputs, leaving no injected name, but setKitColor resolves the missing mapping to the user's name and writes 0.5 to it. The shader's omitted uniform should retain its zero default. The same fallback can write a GL uniform with the wrong type when the authored declaration has a different type.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/kitColor.ts, packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: missing injection metadata treated as a hand-written kit uniform
- confidence: sure

## Instanced glyph coverage uses the horizontal device scale for both axes
- where: packages/renderer/src/shaders/glyphLayer.ts:99 (glyphLayerVertSrc)
- scenario: Draw small instanced text through a two-device-pixel-high viewport of height 2.49 CSS px at DPR 1, with an integer CSS width. The projection and fragment derivatives use a vertical scale of 2/2.49, but the vertex area test and margin use 1 for both axes. An upright glyph whose equally weighted horizontal and vertical field rates would both be 0.179 at scale 1 reaches about 0.201 in the fragment. The layer can pick the point shader, or skip growing that glyph when another glyph selects the area shader, even though the fragment needs area coverage. The probe and quad growth should use the viewport's two actual scales.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/textLayer.ts, packages/renderer/src/gpu/webgpu/wgsl/glyphLayer.ts
- size: function
- cause: one device scale used for independently rounded viewport axes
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
