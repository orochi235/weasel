## A macro alias for the fragment entry point leaves visible paint unpickable
- where: packages/renderer/src/shaders/idOutput.ts:48 (entryPoints)
- scenario: A custom paint fragment declares its single vec4 output and uses `#define ENTRY main` followed by `void ENTRY() { outColor = vec4(1.0); }` → the driver renders it normally, but entry detection only recognizes a literal main and the program draws with the ID attachment disabled, leaving the covered pixel unclaimed or returning the shape beneath it.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/glslSource.ts, packages/renderer/src/shaders/idOutput.ts
- size: design
- cause: entry detection checks unexpanded tokens
- confidence: sure

## Undefining an output-name macro can make the injected fragment fail to compile
- where: packages/renderer/src/shaders/idOutput.ts:70 (colorOutput)
- scenario: Register a GLSL fragment with `#define OUTPUT outColor`, `out vec4 OUTPUT;`, a literal main that writes OUTPUT, and `#undef OUTPUT` after main. The original fragment is valid. The wrapper appends a reference to OUTPUT after its definition has been removed, causing compilation to fail and the draw to disappear.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/kitColor.ts
- size: function
- cause: wrapper reuses the declaration's spelling at a different preprocessor scope
- confidence: sure

## A function-like macro can conceal raw fragment coordinates from retained rendering
- where: packages/renderer/src/shaders/glslSource.ts:205 (expandedGlsl)
- scenario: Register a GLSL shader with `#define PIXEL gl_FragCoord.xy` and `#define PASS(p) (p)` that uses `PASS(PIXEL)` to color stripes. The retained-layer check sees PASS and PIXEL but skips expanding the arguments, so it approves the shader for retention. Drawing into a retained target with a different origin shifts the stripes, whereas the raw-coordinate shader should draw straight through.
- evidence: read
- severity: medium
- size: function
- cause: position checks inspect unexpanded function-like macro arguments
- confidence: sure

## An unwrapped WebGL shader can have its own fade uniform overwritten by group state
- where: packages/renderer/src/shaders/kitColor.ts:56 (setKitColor)
- scenario: Register a single-color GLSL shader whose fragment entry point uses `#define ENTRY main` and whose own `uniform float weasel_fade` controls a tint. The wrapping step declines the macro entry point. On a later shader command that omits the tint uniform inside an opacity-0.5 group, the reset to zero is overwritten with 0.5 by setKitColor. The command therefore picks up a tint despite the documented zero for omitted custom uniforms.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/kitUniforms.ts
- size: function
- cause: kit color lookup falls back to a user uniform when no wrapper was injected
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

<!-- done: 4 findings, files read: 14 -->
