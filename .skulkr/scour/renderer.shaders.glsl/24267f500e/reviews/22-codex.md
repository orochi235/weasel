## A shader macro can corrupt the injected color output layout
- where: packages/renderer/src/shaders/idOutput.ts:123 (wrappableFrag)
- scenario: Register a GLSL fragment with an implicit `out vec4 color;` while `#define location v_worldLocal` is in force, using that macro as a coordinate alias in its body. The original shader is valid. Inserting `layout(location = 0)` at the output declaration makes the driver see `layout(v_worldLocal = 0)`, so compilation fails and the draw disappears. The wrapper's later `#undef` cannot protect an earlier insertion.
- evidence: read
- severity: medium
- size: function
- cause: layout inserted under the caller's active macros
- confidence: sure

## An empty leading macro hides the safe insertion point for a color output
- where: packages/renderer/src/shaders/glslSource.ts:156 (expandTokens)
- scenario: Extend the browser test's shared `OUT` qualifier example with `#define OPTIONAL` and `#define DECL OPTIONAL OUT vec4 fragColor;`, then use `DECL` for the output and keep `OUT vec4 c` on the helper parameter. `OPTIONAL` disappears with the first-token marker. The eventual `out` has two uses and fails the spelling-based fallback in `layoutAt`, so the shader loses group color and picking support. Inserting before `DECL` would qualify only the global output.
- evidence: read
- severity: low
- size: function
- cause: first-token marker is dropped on empty expansion
- confidence: sure

## The uniform table gives the wrong GL setter for integer scalars
- where: packages/renderer/src/shaders/registerProgram.ts:22 (ShaderUniform)
- scenario: Declare an active `uniform int u_mode;` and draw with `uniforms: { u_mode: 2 }`. The table says this value calls `uniform1f`, which would fail for an integer uniform. The reflection-based dispatch in `draw/customShader.ts` accepts the number and writes it as an integer. Plain numbers and plain vector tuples also dispatch to unsigned or signed integer setters when those are the declared types.
- evidence: read
- severity: low
- size: line
- cause: uniform documentation omits declaration-based dispatch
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

<!-- done: 3 findings, files read: 14 -->
