## A transparent source pixel makes the ID composite evaluate a zero denominator

- where: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:20 (fs)
- scenario: Pick through an isolated group whose texture has transparent pixels around its contents. WGSL evaluates the division in select on those pixels, so transparent black produces 0/0 before the alpha test. The ID pass relies on finite-math behavior after creating a NaN where the GLSL counterpart branches before dividing. Transparent pixels should reach the ID logic with a finite zero RGB and zero alpha.
- evidence: read
- severity: medium
- size: line
- cause: eager select operands
- confidence: sure

## A semicolon inside a directive comment breaks shader assembly

- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:112 (liftDirectives)
- scenario: Start a registered shader's WGSL with `diagnostic(off, /* Keep implicit sampling here; see the shader below. */ derivative_uniformity);`. The directive matcher stops at the semicolon in the block comment. The assembler inserts its declarations inside that comment, leaving the user's fragment without the kit definitions after the comment closes. The complete directive should move ahead of the generated declarations.
- evidence: read
- severity: low
- size: function
- cause: directive terminator matched inside comments
- confidence: sure

## A space after var hides a uniform binding from reflection

- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: In the documented tinted registerProgram example, spell the declaration `@group(1) @binding(0) var <uniform> params: Params;`. WGSL accepts the space before the address-space template. Reflection requires the angle bracket to follow var immediately, so the pipeline layout omits the uniform the fragment reads and pipeline validation fails.
- evidence: read
- severity: medium
- size: line
- cause: binding matcher requires adjacent template tokens
- confidence: sure

## A uniform type alias prevents a registered shader from drawing

- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:125 (parseType)
- scenario: In a registered shader's Params struct, define `alias Color = vec4f;` and declare `u_tint: Color`. This is the same host-shareable uniform as the documented vec4f tint and takes the same four-number value. Reflection rejects Color as an unsupported type because it only resolves literal types and struct names, preventing the shader from drawing.
- evidence: read
- severity: low
- size: design
- cause: aliases are absent from type resolution
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/wgsl/glyphLayer.ts
packages/renderer/src/gpu/webgpu/wgsl/glyphPaint.ts
packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts
packages/renderer/src/gpu/webgpu/wgsl/hullCoverage.ts
packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
packages/renderer/src/gpu/webgpu/wgsl/idOut.ts
packages/renderer/src/gpu/webgpu/wgsl/kitPrograms.ts
packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
packages/renderer/src/gpu/webgpu/wgsl/ownDrawPaint.ts
packages/renderer/src/gpu/webgpu/wgsl/paintPrelude.ts
packages/renderer/src/gpu/webgpu/wgsl/paintVertex.ts
packages/renderer/src/gpu/webgpu/wgsl/pathFill.ts
packages/renderer/src/gpu/webgpu/wgsl/patternFill.ts
packages/renderer/src/gpu/webgpu/wgsl/testNdc.ts
packages/renderer/src/gpu/webgpu/wgsl/trimmedRibbon.ts
packages/renderer/src/gpu/webgpu/wgslEntries.ts
packages/renderer/src/gpu/webgpu/wgslLexical.ts
packages/renderer/src/gpu/webgpu/wgslReflect.ts
packages/renderer/src/gpu/webgpu/wgslUniforms.ts

<!-- done: 4 findings, files read: 19 -->
