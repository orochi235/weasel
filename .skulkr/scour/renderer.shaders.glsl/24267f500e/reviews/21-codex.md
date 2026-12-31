## Adding the color location can expand a user macro inside the inserted qualifier
- where: packages/renderer/src/shaders/idOutput.ts:123 (wrappableFrag)
- scenario: Register a single-output fragment with `#define location lightPosition` above `out vec4 fragColor;`, using the macro to name a light position elsewhere in the shader. The original declaration links. The generated `layout(location = 0)` is inserted while the macro is still active, so the driver receives `layout(lightPosition = 0)` and rejects the program. The original fragment should link with the intended color attachment.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glslSource.ts
- size: function
- cause: inserted qualifier ignores the macro environment at its insertion point
- confidence: sure

## Renaming a macro-spelled entry point can invalidate an identical macro redefinition
- where: packages/renderer/src/shaders/idOutput.ts:120 (wrappableFrag)
- scenario: Register a fragment whose assembled source has two identical `#define ENTRY main` directives before `void ENTRY() { fragColor = vec4(1.0); }`. The scanner's current macro points to the second definition, so the wrapper rewrites only the second replacement list. The driver then rejects the differing redefinition where the original pair was valid.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/glslSource.ts
- size: function
- cause: expansion provenance keeps only the latest spelling of an identical definition
- confidence: sure

## A vertex-only line-number macro disables picking for an ordinary fragment shader
- where: packages/renderer/src/shaders/idOutput.ts:144 (withIdOutput)
- scenario: Register a custom vertex stage that passes `float(__LINE__)` to the fragment shader as a diagnostic varying, with a conventional fragment `main` and `out vec4 fragColor;`. The color draw compiles, but a group containing it returns the underlying id in `renderIds`. The vertex scan returns null on the implementation-defined numeric token, so the wrapper gives up before examining the fragment, even though the vertex value cannot affect the injected names or fragment rewrite.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fragment instrumentation requires an exact expansion of unrelated vertex expressions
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
