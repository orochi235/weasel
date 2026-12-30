## A shader macro can corrupt the injected color output layout
- where: packages/renderer/src/shaders/idOutput.ts:123 (wrappableFrag)
- scenario: Register a GLSL fragment with `#define location v_uv` as an alias for the default vertex stage's UV varying, an ordinary `out vec4 color;` declaration, and a main that uses the alias to shade. The original shader compiles. The rewriter inserts `layout(location = 0)` while that macro is active, so the driver sees `layout(v_uv = 0)` and rejects the shader. The registered shader should draw.
- evidence: read
- severity: medium
- size: function
- cause: inserted layout tokens are exposed to source macros
- confidence: sure

## A line-number read in shader code disables group color and picking
- where: packages/renderer/src/shaders/glslSource.ts:291 (scanGlsl)
- scenario: Register a fragment built from generated GLSL that uses `float(__LINE__)` to seed a visual diagnostic or a procedural pattern in its main. Its ordinary single color output and entry point are both explicit. The predefined macro leaves an unknown token and scanGlsl rejects the entire scan, so GlProgram uses the raw shader. A draw in a half-opacity group stays opaque and contributes no ID. The line-number expression does not affect where either wrapper needs to edit the source.
- evidence: read
- severity: low
- size: function
- cause: position-dependent macros are rejected even in ordinary expressions
- confidence: sure

## The uniform upload table gives the wrong GL calls for untyped integer values
- where: packages/renderer/src/shaders/registerProgram.ts:22 (ShaderUniform)
- scenario: In the custom shader shape exercised by WeaselRenderer.shaderUniforms.test.ts, pass `u_n: 7` for `uniform int u_n` and `u_cell: [3, 4]` for `uniform ivec2 u_cell`. The table says these use `uniform1f` and `uniform2fv`, calls that would fail for the declared uniforms. The renderer uses `uniform1iv` and `uniform2iv` based on the reflected types. The public table should describe how the declared type affects these inputs.
- evidence: read
- severity: low
- size: line
- cause: the table omits declared-type dispatch for numbers and tuples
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
