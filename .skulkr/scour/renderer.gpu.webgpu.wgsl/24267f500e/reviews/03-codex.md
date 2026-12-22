## A semicolon in a directive comment breaks assembled shaders
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:99 (liftDirectives)
- scenario: Register a paint fragment that opens with `diagnostic(/* sample; use explicit LOD when possible */ off, derivative_uniformity);`. The directive is valid WGSL, but the matcher stops at the semicolon inside the comment. The paint prelude is inserted between the two halves of the comment, so the generated module loses its declarations and the paint fails to compile.
- evidence: read
- severity: medium
- size: function
- cause: directive terminator search ignores comment boundaries
- confidence: sure

## Whitespace before a uniform address space hides its binding
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: Take the README's registered tint shader and format its declaration as `@group(1) @binding(0) var <uniform> params: Params;`. WGSL accepts the whitespace, but reflection skips the variable. The generated pipeline layout lacks its binding and the shader cannot draw.
- evidence: read
- severity: medium
- size: line
- cause: binding matcher requires the address space to touch var
- confidence: sure

## An alias for a uniform type makes the shader unusable
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:101 (parseType)
- scenario: In the README's tint shader, declare `alias Color = vec4f;` and use `u_tint: Color` in Params so helper functions and uniforms share the same color type. WGSL validates it as a vec4f, but reflection rejects the uniform with an unsupported-type error before its values can be uploaded.
- evidence: read
- severity: medium
- size: design
- cause: uniform reflection never resolves type aliases
- confidence: sure

## A named constant defined from another constant fails binding reflection
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:52 (moduleConsts)
- scenario: A registered shader declares `const FIRST_TEXTURE = 1;` and `const TINT_TEXTURE = FIRST_TEXTURE;` to name the first texture slot, then uses `@binding(TINT_TEXTURE)` on the README's texture binding. The argument is a valid module-scope integer constant, but the reflector ignores its declaration and throws instead of using binding 1.
- evidence: read
- severity: low
- size: function
- cause: module constant collection only recognizes literal initializers
- confidence: sure

## Unicode texture names disappear from the binding layout
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: Rename the README's tint texture and its sampler to `couleur_été` and `couleur_été_sampler` in WGSL, and supply the matching texture key. WGSL accepts these identifiers, but the binding matcher stops at the first accented letter and misses both declarations, leaving the pipeline without the bindings that the shader uses.
- evidence: read
- severity: low
- size: line
- cause: binding identifiers are matched with ASCII-only word characters
- confidence: sure

## Aliasing a vertex input struct drops its attribute locations
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:52 (inputsOf)
- scenario: A caller registers an otherwise working whole module and replaces `v: VertexIn` in its vertex entry with `v: MeshInput`, declared by `alias MeshInput = VertexIn;`. The shader still requires the same location-0 position, but reflection looks for a struct literally named MeshInput and reports no inputs. The renderer cannot build a pipeline with the required vertex attributes.
- evidence: read
- severity: low
- size: function
- cause: entry point reflection looks up IO structs by their immediate spelling
- confidence: sure

## Carriage-return line endings hide shader declarations after a comment
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:12 (stripWgslComments)
- scenario: Register a whole module whose source comes from an editor preserving CR line endings, with a header comment followed by the two entry points. WGSL ends the line comment at the CR, but reflection treats it as extending to the end of the string and throws that the module has no vertex entry. Directive lifting likewise skips directives behind a CR-terminated comment.
- evidence: read
- severity: low
- size: function
- cause: both line comment scans recognize only LF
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

<!-- done: 7 findings, files read: 19 -->
