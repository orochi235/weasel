## Injected layout qualifiers can be rewritten by the shader's macros
- where: packages/renderer/src/shaders/idOutput.ts:123 (wrappableFrag)
- scenario: Register a GLSL fragment with `#define location tileLocation` before an unqualified `out vec4 color;` and an ordinary `main` that writes it. The original shader is valid, but the injected qualifier preprocesses to `layout(tileLocation = 0)` and the program fails to compile. Registration should preserve the valid color program and add the kit outputs without expanding their qualifiers through user macros.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts
- size: function
- cause: layout insertion ignores macros active at the insertion point
- confidence: sure

## An empty macro before an output qualifier can disable shader wrapping
- where: packages/renderer/src/shaders/glslSource.ts:156 (expandTokens)
- scenario: Define `EMPTY` with an empty body, `OUT` as `out`, and `DECLARE` as `EMPTY OUT vec4 color;`. Use `DECLARE` at global scope and `OUT` again in a helper's output parameter. The global output starts the expansion of `DECLARE`, but only the vanished `EMPTY` gets marked first. The wrapper then sees the shared spelling of `out` and gives up, so the shader loses kit color and ID output even though inserting the layout before `DECLARE` would work.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/idOutput.ts
- size: function
- cause: first-token marker is lost when a leading expansion is empty
- confidence: sure

## Conic fills leave the color on their vertical axis undefined
- where: packages/renderer/src/shaders/gradFill.ts:58 (shadePaint)
- scenario: Draw a conic gradient in the standalone gradient shader with angle zero and its center at the center of a device pixel. Pixels directly above or below the center pass a zero second argument to GLSL's two-argument `atan`, where its result is undefined. Those pixels should sample the quarter-turn or three-quarter-turn position, determined by the sign of the gradient-space y coordinate. The batched GLSL path makes the same assumption in its rotated coordinates.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/batchFill.ts
- size: function
- cause: unguarded zero second argument to GLSL atan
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

<!-- done: 3 findings, files read: 14 -->
