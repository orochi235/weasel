## A CR-only line comment can swallow the rest of a valid shader
- where: packages/renderer/src/shaders/glslSource.ts:7 (stripComments)
- scenario: Register a GLSL fragment shader loaded from a file with CR line endings, with its only output declaration before main and a line comment immediately inside main. The comment stripper consumes the remaining statements and closing brace through EOF. The wrapper still finds the output declaration and main signature, then sends malformed GLSL to WebGL instead of drawing the shader.
- evidence: read
- severity: low
- size: function
- cause: line comment scanning recognizes LF only
- confidence: sure

## A forward declaration of main disables picking and group color
- where: packages/renderer/src/shaders/idOutput.ts:59 (wrappableFrag)
- scenario: A registered shader with one ordinary vec4 color output uses a legal fragment entry point prototype `void main();` followed by its definition. MAIN matches both, so the program still paints but claims no pixels in renderIds and skips the group fade and color matrix on the custom shader path. The single entry point definition should receive both wrappers.
- evidence: read
- severity: low
- size: function
- cause: entry point signatures counted without checking for a body
- confidence: sure

## Group color wrapping can make explicitly qualified fragment shaders fail to compile
- where: packages/renderer/src/shaders/kitColor.ts:36 (withKitColor)
- scenario: Register a GLSL fragment with `out highp vec4 outColor;` and a main that assigns a constant premultiplied color. That shader needs no default float precision because its only floating-point declaration is explicitly qualified. The wrapper emits a local vec4 without a precision qualifier, which requires a default float precision in a fragment shader. The custom program fails to compile even in a group with identity color and full opacity.
- evidence: read
- severity: medium
- size: line
- cause: injected local inherits the consumer's default float precision
- confidence: sure

## Alternate GLSL branches can disable picking and group color on the active shader
- where: packages/renderer/src/shaders/idOutput.ts:59 (wrappableFrag)
- scenario: Register a shader that uses `#if DEBUG` to select a diagnostic main and `#else` to select its production main, with one shared color output. WebGL compiles exactly one entry point, but the wrapper counts both before preprocessing. The shader draws and silently ignores custom group fading and picking in both modes.
- evidence: read
- severity: low
- size: design
- cause: wrapper inspects inactive preprocessor branches
- confidence: sure

## Multiline GLSL declarations shift errors to the wrong source line
- where: packages/renderer/src/shaders/idOutput.ts:62 (wrappableFrag)
- scenario: Format a fragment output qualifier and declaration on separate lines, then put a typo later in the shader. The replacement collapses the output declaration to one line, so WebGL's diagnostic names an earlier line than the typo. Splitting the main signature across lines has the same effect during entry-point renaming.
- evidence: read
- severity: low
- size: function
- cause: declaration and signature replacements remove line endings
- confidence: sure

## An identifier in the custom vertex stage can collide with an injected kit uniform
- where: packages/renderer/src/shaders/kitColor.ts:23 (withKitColor)
- scenario: Register both shader stages with a vertex shader that uses `uniform float weasel_colorBias;` for displacement and an ordinary fragment shader. The kit wraps the fragment alone and adds a vec4 uniform with the same name. WebGL rejects the link because the two stages declare incompatible types for one uniform. Both stages should participate in allocating the injected names.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: fixed injected uniform names ignore the other shader stage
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
packages/renderer/src/shaders/pathFill.ts
packages/renderer/src/shaders/patternFill.ts
packages/renderer/src/shaders/registerProgram.ts
packages/renderer/src/shaders/straightRgb.ts
packages/renderer/src/shaders/trimmedRibbon.ts

<!-- done: 6 findings, files read: 13 -->
