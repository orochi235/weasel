## Line comments swallow the rest of a CR-delimited shader
- where: packages/renderer/src/shaders/glslSource.ts:7 (stripComments)
- scenario: Register a GLSL shader read from a CR-delimited file with a line comment before its output declaration and entry point. The comment scanner only stops at LF and drops the remaining source from the wrapper's analysis, so the shader loses group color and ID output even though CR ends the comment in GLSL.
- evidence: read
- severity: low
- fix:
- size: function
- cause: LF-only newline handling
- confidence: sure

## A small radial gradient fails to reach its final stop at its radius
- where: packages/renderer/src/shaders/gradFill.ts:56 (shadePaint)
- scenario: Zoom in on a radial gradient with a positive radius of 0.00005 scene units. The bind path sends that radius unchanged, but the shader samples the middle of the ramp at the specified outer radius and reaches the final stop at twice that distance.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts
- size: line
- cause: fixed minimum denominator in paint coordinates
- confidence: sure

## Alternate preprocessor branches disable group color and picking
- where: packages/renderer/src/shaders/idOutput.ts:59 (wrappableFrag)
- scenario: Register a shader with a shared color output and separate main definitions in the #if and #else branches of a compile-time feature switch. The raw count declines both wrappers, losing group fade and picking even though the active shader has exactly one output and one entry point.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/kitColor.ts
- size: design
- cause: counting entry points before preprocessing
- confidence: sure

## A macro for color location 0 disables wrapping
- where: packages/renderer/src/shaders/idOutput.ts:41 (COLOR_OUT)
- scenario: Register a single-output GLSL shader using a constant macro for location 0, such as #define COLOR_SLOT 0 followed by layout(location = COLOR_SLOT) out vec4 color;. The declaration is valid after preprocessing, but the recognizer requires a literal 0. The shader draws without inherited fade or color mapping and contributes no picking ID.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/kitColor.ts
- size: design
- cause: literal layout-location matching
- confidence: sure

## A custom variable containing the fade uniform name disables group color
- where: packages/renderer/src/shaders/kitColor.ts:25 (withKitColor)
- scenario: Register a single-output shader with a local float named weasel_fadeAmount to control its own procedural fade, then draw it in a group at half opacity. The substring check skips the wrapper and the group opacity and color matrix never apply.
- evidence: read
- severity: low
- fix:
- size: line
- cause: substring-based uniform collision detection
- confidence: sure

## The group color wrapper adds a float declaration without required precision
- where: packages/renderer/src/shaders/kitColor.ts:36 (withKitColor)
- scenario: Register a fragment shader with `out highp vec4 color;` and a main that writes `vec4(1.0)`, using explicit declaration qualifiers and no default float precision. The output recognizer accepts it, but the injected bare vec4 temporary needs a float precision qualifier. WebGL rejects the resulting fragment shader, so the draw disappears.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: generated temporary relies on a user-defined default precision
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
