## A semicolon in a directive comment breaks shader assembly
- where: packages/renderer/src/gpu/webgpu/wgsl/wgslLexical.ts:99 (liftDirectives)
- scenario: A registered paint starts with `diagnostic(/* why; see below */ off, derivative_uniformity);`. The assembler splits inside the comment and inserts the prelude there. The open comment hides the prelude until its closing marker, leaving references to the prelude's types and entry helpers unresolved.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: function
- cause: directive terminator search includes comments
- confidence: sure

## Whole-module uniform types fail when spelled through an alias
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:123 (parseType)
- scenario: A registered shader declares `alias Tint = vec4f;` and then `struct Params { tint: Tint }`, bound as a uniform. Reflection throws for the valid Tint type and the shader cannot draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: alias declarations are never resolved
- confidence: sure

## Spacing before a uniform address space drops the entire binding
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: A whole module uses `@group(1) @binding(0) var <uniform> tint: vec4f;`. The reflection regex requires the opening angle bracket immediately after var, so the used binding and its setter name disappear even though WGSL allows the space.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: line
- cause: binding regex requires adjacent tokens
- confidence: sure

## A named alias for a fragment input hides its position builtin
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:52 (structInputs)
- scenario: A whole-module shader declares `struct Inputs { @builtin(position) p: vec4f }` and `alias In = Inputs;`, then reads `in.p` from a fragment argument of type In. The grouping bounds check sees no position builtin and can use a cropped target, changing the framebuffer coordinates read by the shader.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: design
- cause: IO struct lookup ignores aliases
- confidence: sure

## Arithmetic location constants reject valid shader entry signatures
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:49 (moduleConsts)
- scenario: A whole-module shader defines `const UV = 0 + 1;` and uses `@location(UV)` for its UV input. The constant never enters the reflection table and the program throws before drawing despite the value being a valid constant location.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: design
- cause: constant reflection recognizes only integer literals
- confidence: sure

## A CR-only shader loses all declarations after its first line comment
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:13 (stripWgslComments)
- scenario: Register a whole WGSL module from a string joined with carriage returns, with an opening line comment followed by ordinary vertex and fragment entries. WGSL terminates the comment at the carriage return, but reflection deletes through the end of the string and reports missing entry points. The directive scanner has the same newline assumption.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: line
- cause: line comments only recognize LF
- confidence: sure

## A non-ASCII texture name disappears from reflection
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: A registered module uses a sampled texture named `色` and its sampler `色_sampler`. Both are valid WGSL identifiers, but the binding regex cannot capture either name, so registration never exposes the texture setter and the draw cannot bind the shader's resources.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: identifier regex only accepts ASCII word characters
- confidence: sure

## Aliased fragment output structs lose their attachment locations
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:90 (reflectEntries)
- scenario: A whole-module fragment entry returns `Result` where `alias Result = Out;` and Out declares location 0 color and location 1 id. Reflection searches for a struct literally named Result and reports zero outputs, so the pipeline cannot select the declared id output.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: design
- cause: output lookup treats the return type as a literal struct name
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
<!-- done: 8 findings, files read: 20 -->
