## A comment inside a module directive can split the directive during assembly
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:99 (liftDirectives)
- scenario: A registered paint opens with `diagnostic(off, /* derivatives; intentionally allowed */ derivative_uniformity);` → the regex ends at the semicolon inside the comment and inserts the kit declarations inside that comment, leaving the assembled module without its kit declarations. The complete directive should move before the prelude.
- evidence: read
- severity: low
- fix:
- size: function
- cause: directive terminator matched inside comment
- confidence: sure

## Whitespace around the uniform address-space template hides its binding
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: A registered shader changes `var<uniform> params: Params;` to the equivalent `var <uniform> params: Params;` → reflection skips the binding, and the explicit layout built by WgpuProgram lacks the uniform the shader requires.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: binding regex requires adjacent var and template opener
- confidence: sure

## Type aliases hide supported uniform types from reflection
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:101 (parseType)
- scenario: A registered shader moves its tint member type into `alias Tint = vec4f;` and declares `u_tint: Tint` in its uniform struct → the same supported four-float uniform now throws an unsupported-type error during program creation.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: type reflection never resolves aliases
- confidence: sure

## Vertex input and fragment result aliases hide shader locations
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:26 (structBody)
- scenario: A registered whole WGSL module uses `alias Input = VertexInput;` for its vertex parameter or `alias Output = FragmentOutput;` for its fragment result → reflection looks for a struct literally named Input or Output and reports no locations from it, so the pipeline cannot configure the same attributes or outputs as it does with the struct name directly.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts, packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: design
- cause: entry reflection only resolves direct struct names
- confidence: sure

## Constant expressions in shader attributes fail program creation
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:65 (attributeInt)
- scenario: A registered WGSL module assigns consecutive resource bindings using `const BASE = 0;` and `@binding(BASE + 1)` → the shader's constant expression is valid, but the kit throws during reflection before drawing. The same failure occurs with a named constant initialized to an expression.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts, packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: attribute evaluation only handles literals and literal-valued constants
- confidence: sure

## Entry reflection loses an attribute when two input scopes reuse its name
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:69 (reflectEntries)
- scenario: A registered whole-module vertex stage takes a direct `@location(0) position: vec2f` parameter and a second struct parameter whose member is `@location(1) position: vec2f` → both locations are recorded, but the struct member overwrites the direct parameter in the name map. A geometry binding by `a_position` feeds location 1 while location 0 falls back to the missing-attribute value. Reflection should detect the ambiguous name or give both inputs distinct bindable names.
- evidence: read
- severity: low
- fix:
- size: design
- cause: distinct WGSL declaration scopes flattened into one name map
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

<!-- done: 6 findings, files read: 19 -->
