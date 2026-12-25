## Whitespace before a uniform address space makes the binding disappear
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: Register a shader with `@group(1) @binding(0) var <uniform> paint: Paint;` and read a color from that block in its fragment. WGSL accepts the space between the tokens, but the reflection regex skips the declaration, so the explicit pipeline layout lacks the binding and the shader cannot draw. Removing the space restores the binding.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: reflection requires the address-space template to touch var
- confidence: sure

## Uniform type aliases reject otherwise supported paint blocks
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:125 (parseType)
- scenario: Register a WGSL paint with `alias Tint = vec4f;` and a group-1 block containing `color: Tint`. The member has the same layout and draw input as `color: vec4f`, but reflection fails with an unsupported type error before the color can be uploaded.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: type lookup omits module-scope aliases
- confidence: sure

## Vertex and fragment IO struct aliases hide pipeline locations
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:24 (structBody)
- scenario: Register a whole module with `alias VertexInput = Input;` and `@vertex fn vs(v: VertexInput)`, where `Input` declares a position at location 0. Reflection looks for a struct named VertexInput and returns no input locations, so the layout fails to supply the position required by the entry point. A fragment result alias likewise hides its color output.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: function
- cause: direct struct-name lookup omits aliases
- confidence: sure

## CR-only shader source loses declarations after a line comment
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:14 (stripWgslComments)
- scenario: Register a whole WGSL module with CR-only line endings and a leading line comment. WGSL ends the comment at the CR, but the reflection reader blanks through the end of the source and rejects the module because it cannot see either entry point.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: line comment scanning only looks for LF
- confidence: sure

## Computed constant locations prevent custom shaders from drawing
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:70 (moduleConsts)
- scenario: A whole module declares `const FIRST = 0;` and `const UV = FIRST + 1;`, then annotates its texture-coordinate input with `@location(UV)`. WGSL evaluates the location to 1, but reflection discards the computed declaration and throws when resolving UV.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts, packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: the integer constant table only reads literal initializers
- confidence: sure

## Non-ASCII entry-point names make valid modules look incomplete
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:41 (entry)
- scenario: A whole module declares `@vertex fn 頂点` with a normal position input and a matching fragment stage. The shader is valid WGSL, but registration fails with a missing vertex entry point because the entry regex cannot read the identifier.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts, packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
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

<!-- done: 6 findings, files read: 20 -->
