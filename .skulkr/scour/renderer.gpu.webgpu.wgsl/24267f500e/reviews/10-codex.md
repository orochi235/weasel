## A line comment can hide the rest of a CR-only WGSL module from reflection
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:14 (stripWgslComments)
- scenario: Register a whole WGSL module generated with carriage-return line endings and an opening line comment. WGSL ends the comment at the carriage return, but the reader blanks through EOF and reflectEntries reports missing entry points.
- evidence: read
- severity: low
- size: line
- cause: Searches only for LF when closing a line comment.
- confidence: sure

## Whitespace before a uniform address-space qualifier hides the binding
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: Register a whole WGSL shader using a fragment uniform declared as `@group(0) @binding(0) var <uniform> tint: vec4f;`. The GPU recognizes the declaration, while reflection omits it and the renderer cannot bind or set tint. A block comment between var and the qualifier has the same effect.
- evidence: read
- severity: medium
- size: line
- cause: The binding regex requires the opening angle bracket to immediately follow var.
- confidence: sure

## A uniform type alias prevents shader registration
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:122 (parseType)
- scenario: Register a whole WGSL shader declaring `alias Color = vec4f;` and using Color for a uniform struct member. The member has the same layout as vec4f, but reflection rejects it as unsupported and the renderer cannot use the shader.
- evidence: read
- severity: medium
- size: design
- cause: Type resolution recognizes built-in spellings and struct names only.
- confidence: sure

## An aliased entry-point struct loses its reflected locations
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:23 (structBody)
- scenario: Register a whole WGSL module with a position attribute in struct Vertex and `alias Input = Vertex;`, then declare the vertex entry parameter as `v: Input`. The shader still needs the position attribute, but reflection searches for a struct named Input and returns no input locations or names.
- evidence: read
- severity: medium
- size: function
- cause: Entry-point IO lookup matches only literal struct names.
- confidence: sure

## A one-element sampler array disappears from WGSL name lookup
- where: packages/renderer/src/gpu/webgpu/wgslNames.ts:23 (wgslTextureArrays)
- scenario: Port a registered shader with a GLSL `layers[1]` sampler array to WGSL using the renderer's suffixed sampler convention (`layers_0` and `layers_0_sampler`). Calling `setTexture('layers', texture, 0)` cannot find the texture because discovery drops index zero and there is no second element to register the base name.
- evidence: read
- severity: low
- size: line
- cause: Array discovery only registers the base upon seeing an index above zero.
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

<!-- done: 5 findings, files read: 20 -->
