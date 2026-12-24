## Multiline shader declarations shift compiler diagnostics
- where: packages/renderer/src/shaders/idOutput.ts:61 (wrappableFrag), packages/renderer/src/shaders/idOutput.ts:80 (renamedMain)
- scenario: Register a fragment with the output type and name on separate lines, or with the main parameter list split across lines. The rewrite collapses those spans onto single lines, so an error later in the shader is reported above the author's actual line.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: whitespace-consuming replacements discard line breaks
- confidence: sure

## Conditional shader variants lose group color and picking
- where: packages/renderer/src/shaders/idOutput.ts:57 (wrappableFrag)
- scenario: Register GLSL with a feature flag selecting between two complete main definitions in an #if/#else. The compiler sees one main and one color output, but the wrapper counts both main definitions, so a tagged shader in a faded group renders without the group fade and writes no pick ID.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: entry point detection counts inactive preprocessor branches
- confidence: sure

## User shader names can suppress picking without colliding
- where: packages/renderer/src/shaders/idOutput.ts:91 (withIdOutput)
- scenario: A tagged custom shader uses a local named u_weaselIdPreview for its own visualization. The wrapper skips ID output because the name contains u_weaselId, even though GLSL treats them as distinct identifiers.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: substring check for a reserved uniform name
- confidence: sure

## Kit color uniforms can collide with a valid custom shader
- where: packages/renderer/src/shaders/kitColor.ts:25 (withKitColor)
- scenario: A custom shader already declares a vec3 uniform named weasel_colorBias for its own RGB adjustment. The wrapper only checks for weasel_fade and appends a vec4 declaration under the existing name, turning the valid shader into a compile failure.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: fixed injected uniform names with an incomplete collision check
- confidence: sure

## Continued line comments can expose code in a rewritten shader
- where: packages/renderer/src/shaders/glslSource.ts:6 (stripComments)
- scenario: A custom GLSL ES 3.00 fragment has a two-line comment whose first line ends in a backslash immediately followed by a newline. GLSL splices that newline before recognizing comments. The stripper removes the backslash and stops at the physical newline, exposing the second line in the shader submitted for compilation. A prose continuation before the output declaration can make the registered shader fail to draw.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: physical line scanning ignores GLSL line splicing
- confidence: likely

## A magnified small radial gradient extends past its declared radius
- where: packages/renderer/src/shaders/gradFill.ts:56 (shadePaint)
- scenario: Draw a radial gradient of radius 0.00005 in a world coordinate system zoomed so that radius covers 50 screen pixels. At the declared rim the shader samples the midpoint of the ramp because it divides by 0.0001. The final stop should already be reached at the rim. The same floor affects short nonzero linear gradients on this shader path.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts
- size: line
- cause: minimum denominator also changes positive lengths and radii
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
