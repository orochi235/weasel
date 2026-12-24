## A trailing GLSL line comment can swallow the next statement in a CR-only source
- where: packages/renderer/src/shaders/glslSource.ts:7 (stripComments)
- scenario: Register a GLSL fragment loaded from a file with bare CR line endings, with a line comment immediately before the color assignment in main. The original comment ends at CR. If the required output and main header precede the comment, the wrapper still recognizes them after stripping, but the stripper eats the assignment and closing brace through EOF, and WebGL receives a malformed shader.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/glslSource.ts
- size: function
- cause: line comment scanner recognizes only LF
- confidence: likely

## Multiline GLSL declarations shift compiler diagnostics after wrapping
- where: packages/renderer/src/shaders/idOutput.ts:62 (wrappableFrag)
- scenario: Register a fragment that puts its output's layout qualifier on one line and its out declaration on the next, with a typo later in the shader. The replacement joins those two lines before WebGL compiles the source, so the diagnostic points above the typo in the source the caller supplied. The main renaming at line 80 also collapses newlines inside a formatted main signature.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/idOutput.ts
- size: function
- cause: replacements consume declaration whitespace without preserving line endings
- confidence: sure

## Conditional GLSL entry points silently lose group color mapping and picking
- where: packages/renderer/src/shaders/idOutput.ts:59 (wrappableFrag)
- scenario: Register a fragment with one global vec4 output and separate debug and normal main definitions under opposite branches of a preprocessor conditional. WebGL compiles one main. The wrapper counts both, so withKitColor returns the original shader and withIdOutput declines it. A custom draw using the shader inside a non-isolated faded group keeps its original alpha and cannot claim a pixel in renderIds.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/idOutput.ts
- size: design
- cause: entry-point counting runs before GLSL preprocessing
- confidence: sure

## A fragment's own color-bias uniform can make a custom program fail compilation
- where: packages/renderer/src/shaders/kitColor.ts:25 (withKitColor)
- scenario: Register a GLSL fragment with one ordinary vec4 output and a vec4 uniform named weasel_colorBias which the draw command supplies for its own color adjustment. The wrapper checks for weasel_fade alone and appends a duplicate declaration of weasel_colorBias. WebGL rejects the resulting fragment even outside a group.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/kitColor.ts, packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: injected uniform names are fixed and only the fade name is checked
- confidence: sure

## A custom vertex uniform can collide with the generated picking uniform
- where: packages/renderer/src/shaders/idOutput.ts:91 (withIdOutput)
- scenario: Register a GLSL program with a custom vertex stage using a float u_weaselId as an instance or animation input, and an ordinary fragment stage with no reference to it. The collision check reads only the fragment. The generated highp vec4 of the same uniform name in the fragment conflicts at link time, leaving even normal color draws blank.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/idOutput.ts, packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/draw/idFrame.ts
- size: design
- cause: generated uniform uniqueness is checked on only one stage
- confidence: sure

## Re-registering an edited source object leaves existing renderers running the old shader
- where: packages/renderer/src/shaders/registerProgram.ts:168 (registerProgram)
- scenario: An editor registers a typed source object, draws a frame, edits source.glsl.frag in place, and re-registers with replace enabled. The registry and CustomPrograms both retained the same object, so the equality and identity checks see no change. The existing renderer keeps the old program while a newly created renderer compiles the edited text.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: mutable registered source doubles as the compilation snapshot
- confidence: sure

## The WGSL registration contract overstates which fragment entry points are accepted
- where: packages/renderer/src/shaders/registerProgram.ts:71 (ProgramSource)
- scenario: Supply a WGSL fragment with its own @fragment entry point and leave vert unset, following the documented default-vertex behavior and own-entry-point allowance. wgslModuleOf recognizes whole modules only by @vertex in frag. It therefore appends a generated fragment entry point calling fragment(in), which this source never defined, and the command draws nothing. A whole module with both entry points in frag is the supported raw form.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: line
- cause: documentation omits the whole-module vertex entry point requirement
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
