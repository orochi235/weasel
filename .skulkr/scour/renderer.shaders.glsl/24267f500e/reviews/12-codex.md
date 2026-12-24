## Shader wrapping shifts compiler diagnostics after multiline declarations
- where: packages/renderer/src/shaders/idOutput.ts:62 (wrappableFrag), packages/renderer/src/shaders/idOutput.ts:80 (renamedMain)
- scenario: Register a fragment whose output declaration spans two lines or whose signature breaks after `void main(`. The replacements collapse those lines, so a later compile error names an earlier source line. Comment stripping preserves line breaks, but the subsequent rewrites need to preserve them as well.
- evidence: read
- severity: low
- size: function
- cause: multiline matches replaced with single-line strings
- confidence: sure

## Conditional shader declarations disable picking and group color
- where: packages/renderer/src/shaders/idOutput.ts:59 (wrappableFrag)
- scenario: Register a shader that chooses between two location-zero vec4 outputs with a compile-time `#if` and `#else`, with each branch writing its chosen output. GLSL sees one color output and compiles, while the wrapper counts both declarations in raw source. An opaque draw in a tagged group leaves the pick attachment unchanged and a custom draw ignores group alpha because both wrappers decline it.
- evidence: read
- severity: medium
- size: design
- cause: global declaration counts include inactive preprocessor branches
- confidence: sure

## A prefixed shader identifier suppresses ID output
- where: packages/renderer/src/shaders/idOutput.ts:91 (withIdOutput)
- scenario: A registered fragment uses `u_weaselIdTint` as its own tint uniform and has one standard vec4 output. The substring check treats the tint as the renderer's reserved `u_weaselId`, so the visible draw in a tagged group cannot be picked even though the exact reserved identifier is available.
- evidence: read
- severity: low
- size: line
- cause: reserved name tested as substring
- confidence: sure

## A prefixed shader identifier suppresses inherited group color
- where: packages/renderer/src/shaders/kitColor.ts:25 (withKitColor)
- scenario: A custom fragment uses a helper called `weasel_fadeEdge` and writes an opaque white interior. Draw it in a group with alpha 0.5. The helper's name contains `weasel_fade`, so the wrapper returns the source untouched and the interior stays opaque.
- evidence: read
- severity: low
- size: line
- cause: reserved name tested as substring
- confidence: sure

## Custom shader uniforms can collide with the group color wrapper
- where: packages/renderer/src/shaders/kitColor.ts:32 (withKitColor)
- scenario: Register a valid shader with its own uniform `weasel_colorBias`, used in its paint calculation. The guard checks only `weasel_fade`; the generated GLSL declares another uniform with the same name and compilation fails. The original shader would compile and the group transform needs a separate binding.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/customShader.ts, packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: partially checked fixed wrapper bindings
- confidence: sure

## Editing a registered shader source in place defeats replacement
- where: packages/renderer/src/shaders/registerProgram.ts:168 (registerProgram)
- scenario: Keep a typed `ShaderSource` for a live shader editor, register it and draw once. Assign the edited fragment string to its `frag` and register the source again with `{ replace: true }`. The registered value and the renderer's compiled-source record still reference that same object, so equality sees the edited string on both sides and the live draw keeps the previous program. Replacement should compare against the source captured at registration.
- evidence: read
- severity: medium
- size: design
- cause: mutable shader stages aliased by the registry and compiled-source cache
- confidence: sure

## Unpremultiplication darkens translucent texture edges before an alpha-raising color matrix
- where: packages/renderer/src/shaders/straightRgb.ts:8 (straightRgb)
- scenario: Draw a white pattern tile with a transparent texel beside an opaque white texel and a matrix that preserves RGB while raising alpha. On the transparent side of the filtered edge, a bilinear sample can have RGB and alpha both 0.00005. Its straight color is white, but the divisor floor produces gray. The matrix makes that gray visible as a fringe. Positive alpha must be removed even below the floor.
- evidence: read
- severity: low
- size: line
- cause: positive alpha floored during unpremultiplication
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

<!-- done: 7 findings, files read: 13 -->
