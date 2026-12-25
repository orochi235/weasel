## Whitespace before a uniform address space hides the binding
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: In the documented tinted WGSL program, format the binding as `@group(1) @binding(0) var <uniform> params: Params;` or put a block comment between `var` and `<uniform>`. WGSL accepts the token spacing, but the reflector omits the declaration. The shader still reads group 1 binding 0, so the pipeline layout is missing a required binding and the draw fails.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: the declaration regex requires the template opener to touch var
- confidence: sure

## A type alias for a uniform vector prevents a registered shader from drawing
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:101 (parseType)
- scenario: In the documented tinted WGSL program, use `alias Tint = vec4f;` and declare `u_tint: Tint` in Params. Registration rejects the member as an unsupported type even though the documented four-component uniform value and its shader layout are identical to those of a direct vec4f member.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reflection never resolves WGSL aliases
- confidence: sure

## Aliases hide the locations and position built-in of entry-point structs
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:26 (structBody)
- scenario: A whole-module shader returns `Output` from its fragment entry, with `alias Output = FragOutput;` and a location-0 color field in FragOutput. The reflected set is empty and the pipeline's color write mask is zero. The same lookup misses vertex inputs in an aliased input struct and misses a fragment's position built-in when checking whether a whole module depends on drawing-buffer coordinates.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: function
- cause: entry IO reflection treats a type name as a literal struct name
- confidence: sure

## A carriage-return line ending lets a line comment swallow the rest of a shader
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:14 (stripWgslComments)
- scenario: Register a whole WGSL module loaded from a text asset with CR-only line endings and a comment on the first line. WGSL terminates the comment at CR, but the reader blanks everything from the comment to EOF because it only looks for LF. The whole-module detector misses the entry points and the assembler adds wrappers for functions the module never declared.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the comment scanner recognizes only LF as a line terminator
- confidence: sure

## A texture named with a Unicode identifier disappears from the pipeline layout
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: Use the documented tinted shader with `画像` and `画像_sampler` in place of `u_tex` and `u_tex_sampler`, and pass the texture handle as `{ 画像: handle }`. WGSL accepts those identifiers, but the declaration matcher skips both bindings and the WebGPU pipeline cannot draw the shader.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: function
- cause: the binding matcher accepts only ASCII word characters in identifiers
- confidence: sure

## Arrays of uniform records cannot be set through command uniforms
- where: packages/renderer/src/gpu/webgpu/wgslUniforms.ts:134 (uniformElements)
- scenario: A registered shader's Params struct contains `lights: array<Light, 2>`, with `struct Light { pos: vec2f, radius: f32, intensity: f32 }`. A command supplies eight numbers under `lights`. The writer already knows how to pack the two 16-byte records, but reflection reports the element type as the string Light, which the command uniform setter rejects. The shader keeps zero light values.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/customShader.ts, packages/renderer/src/gpu/types.ts
- size: design
- cause: the array setter requires a GLSL element type even for WGSL records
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
<!-- done: 6 findings, files read: 20 -->
