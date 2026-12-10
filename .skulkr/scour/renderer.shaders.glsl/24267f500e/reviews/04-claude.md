# Findings: renderer.shaders_2

## withIdOutput counts a function's `out` parameter on its own line as a second output, so the shader silently writes no ids
- where: packages/renderer/src/shaders/idOutput.ts:31 (ANY_OUT, used by withIdOutput at :46)
- scenario: a custom fragment shader registered with `registerProgram` that has a helper with its parameter list wrapped one parameter per line, e.g.
  ```glsl
  void shade(in vec2 p,
             out vec4 c) { ... }
  ```
  `ANY_OUT` (`^[ \t]*(?:layout…)?(?:flat|smooth)?out\s+`, multiline) matches the indented `out vec4 c)` line as a global-scope output, so `count(ANY_OUT, frag)` is 2 and `withIdOutput` returns `null`. The program is then built without the id write, and in an id frame it draws with attachment 1 switched off: everything the shader paints can't be picked, and nothing warns. It should only count declarations at global scope (an `out` declaration ends in `;`, not `,` or `)`), so a parameter isn't counted.
- evidence: read (traced the regex against the input)
- severity: medium
- fix: packages/renderer/src/shaders/idOutput.ts
- size: line
- cause: output regex matches function parameters
- confidence: sure

## Files read
packages/renderer/src/shaders/glslSource.ts
packages/renderer/src/shaders/glyphCell.ts
packages/renderer/src/shaders/glyphLayer.ts
packages/renderer/src/shaders/glyphPaint.ts
packages/renderer/src/shaders/gradFill.ts
packages/renderer/src/shaders/hullCoverage.ts
packages/renderer/src/shaders/idOutput.ts
packages/renderer/src/shaders/pathFill.ts
packages/renderer/src/shaders/patternFill.ts
packages/renderer/src/shaders/registerProgram.ts
packages/renderer/src/shaders/straightRgb.ts
packages/renderer/src/shaders/trimmedRibbon.ts

<!-- done: 1 findings, files read: 12 -->
