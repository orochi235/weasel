## A compositing operator can assign an ID to an empty source pixel
- where: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:54 (fs)
- scenario: A source-in group with its own pick ID has a transparent pixel inside its compositing quad. An enclosing isolated group has a positive alpha bias. At that pixel the operator adds zero alpha, but owedAlpha applies the enclosing bias to zero, so the ID compositor claims the pixel for the inner group. The enclosing color composite skips empty source pixels, so that group contributed no visible paint there. The same test can retain a destination ID after an operator reduces the destination contribution to zero.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts
- size: function
- cause: alpha bias applied to zero blend contributions
- confidence: likely

## A comment containing a semicolon traps a shader directive below the prelude
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:99 (liftDirectives)
- scenario: A custom shader begins with `enable /* f16; needed by the shared helper */ f16;`. The directive scan stops at the semicolon inside the comment. The inserted prelude is then inside that comment, and the directive and generated entry points no longer assemble into a valid shader.
- evidence: read
- severity: low
- size: function
- cause: directive terminator matched inside comments
- confidence: sure

## A space after var makes a uniform invisible to reflection
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: A registered shader uses `@group(1) @binding(0) var <uniform> params: Params;` and reads params in its fragment. WGSL accepts that whitespace, but the binding regex skips the whole declaration. The renderer therefore omits the uniform from its pipeline layout and cannot draw the shader.
- evidence: read
- severity: medium
- size: line
- cause: address-space template must immediately follow var in the regex
- confidence: sure

## A named constant works in a layout attribute only if it is assigned a literal
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:52 (moduleConsts)
- scenario: A custom shader shares a slot convention using `const FIRST = 1; const UV = FIRST + 1;` and declares a vertex UV at `@location(UV)`. WGSL resolves the constant to location 2, but reflection throws and tells the caller to give it a module-scope const, which UV already is. Fixed uniform array lengths derived from another constant fail for the same reason.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts, packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: design
- cause: constant discovery accepts only literal initializers
- confidence: sure

## Uniform declarations using type aliases fail reflection
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:101 (parseType)
- scenario: A registered paint declares `alias Color = vec4f;` and uses `tint: Color` in its group-1 uniform struct. WebGPU accepts the type alias and lays it out as a vec4f, but the reflector records an unsupported type error and throws when it reaches the uniform binding.
- evidence: read
- severity: medium
- size: design
- cause: module aliases are absent from type resolution
- confidence: sure

## Aliasing a shader's I/O struct drops its input or output locations
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:26 (structBody)
- scenario: A complete registered module defines `struct VertexIn { @location(0) position: vec2f }`, then `alias In = VertexIn;` and takes a parameter of type In. The GPU entry point consumes location 0, but reflection searches for a struct named In and reports no vertex attributes. The renderer cannot bind the geometry required by the shader. A fragment return struct reached through an alias likewise loses its output locations.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: I/O lookup requires the type spelling to match a struct declaration
- confidence: sure

## Unicode shader entry-point names are rejected
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:41 (entry)
- scenario: A complete registered shader names its vertex entry point `vértice`. The name is a valid WGSL identifier, but the ASCII-only matching fails before the opening parenthesis and the renderer throws that the shader has no vertex entry point. Non-ASCII attribute names also disappear from reflection through the same identifier assumption.
- evidence: read
- severity: low
- size: function
- cause: ASCII-only identifier patterns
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
