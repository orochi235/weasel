## Uniform reflection silently skips bindings with a space before the address-space clause
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: Format the README's tinted shader binding as `@group(1) @binding(0) var <uniform> params: Params;`. WGSL permits the space, but reflection omits the binding, so the render pipeline lacks the uniform buffer the shader reads.
- evidence: read
- severity: medium
- size: line
- cause: declaration regex requires the template delimiter to touch the keyword
- confidence: sure

## Uniform reflection rejects aliases for supported types
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:101 (parseType)
- scenario: In the documented tinted shader, use `alias Tint = vec4f;` and declare `u_tint: Tint` in Params. The same four-component value and shader operation are valid WGSL, but registration fails because Tint is neither a recognized built-in nor a reflected struct.
- evidence: read
- severity: medium
- size: function
- cause: alias declarations are never resolved
- confidence: sure

## Non-ASCII uniform names fail to bind in registered WGSL shaders
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: In the documented tinted shader, name the uniform block type `色設定` and leave its members and bindings unchanged. Both the struct declaration and its use are legal WGSL. Reflection skips the declaration, then rejects the binding's type as unsupported.
- evidence: read
- severity: low
- size: function
- cause: ASCII-only identifier matching
- confidence: sure

## Whole WGSL modules lose entry-point locations when an interface struct is aliased
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:26 (structBody)
- scenario: Register a whole WGSL module with a vertex input struct Vertex containing the quad's location fields, then use `alias Input = Vertex;` and `@vertex fn vs(v: Input)`. The reflected location list is empty, so the renderer builds a pipeline without the vertex attributes the shader requires. A fragment result alias similarly hides its color output from reflection.
- evidence: read
- severity: medium
- size: function
- cause: interface lookup requires the literal struct declaration name
- confidence: sure

## A fragment input alias conceals its position builtin from retained rendering
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:58 (fragmentHasPositionInput)
- scenario: Register a whole shader that colors pixels using fragment position, declared on Varyings, and give its fragment entry a parameter of type `alias FragmentInput = Varyings` via a module-scope alias declaration. The raw-position check returns false, allowing position-dependent output to be treated as reusable by the retained renderer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: function
- cause: position detection does not resolve interface aliases
- confidence: likely

## A CR-only line comment hides the rest of a WGSL module from reflection
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:14 (stripWgslComments)
- scenario: Register a whole shader imported with CR-only line endings and a leading `//` comment. WGSL ends the comment at CR. The reader searches only for LF and blanks the shader through EOF, hiding its entry points and bindings.
- evidence: read
- severity: low
- size: line
- cause: incomplete line terminator recognition
- confidence: sure

## Computed WGSL constants cannot size a supported uniform array
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:58 (moduleConsts)
- scenario: In a registered shader with a uniform `array<vec4f, COUNT>`, change `const COUNT = 4u;` to `const BASE = 2u; const COUNT = BASE * 2u;` to share the count with other shader code. The layout stays identical in WGSL, but registration now throws an unknown array size error because the const collector omits COUNT. Computed constants used for group, binding, or location numbers have the same problem.
- evidence: read
- severity: low
- size: design
- cause: constant reflection recognizes only literal initializers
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
packages/renderer/src/gpu/webgpu/wgslNames.ts
packages/renderer/src/gpu/webgpu/wgslReflect.ts
packages/renderer/src/gpu/webgpu/wgslUniforms.ts

<!-- done: 7 findings, files read: 20 -->
