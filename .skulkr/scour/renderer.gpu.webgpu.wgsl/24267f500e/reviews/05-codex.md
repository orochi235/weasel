## A semicolon in a directive comment breaks custom shader assembly
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:112 (liftDirectives)
- scenario: A registered function-style paint begins with `diagnostic(/* reason; see below */ off, derivative_uniformity);`. The matcher stops at the comment's semicolon, so assemblePaintWgsl inserts its prelude inside the block comment. The GPU loses the prelude declarations and rejects the shader. The entire directive should precede the prelude.
- evidence: read
- severity: low
- fix:
- size: function
- cause: directive terminators are matched inside comments
- confidence: sure

## A uniform declaration with whitespace before its address space is skipped
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: A registered paint uses the README's group-1 parameter block with `@group(1) @binding(0) var <uniform> params: Params;`. WGSL permits the space between the tokens. The regex requires `var<` or `var` followed by an identifier, so the uniform disappears from reflection and the pipeline layout omits the binding used by the shader.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: address-space matcher requires adjacent tokens
- confidence: sure

## An alias for a supported uniform type prevents the shader from registering
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:124 (parseType)
- scenario: A registered tinted shader uses `alias Tint = vec4f;` and declares `struct Params { u_tint: Tint }` in the README's parameter block. The GPU sees a four-float vector and the caller can supply the usual four numbers. Reflection marks Params unlaid and throws on the uniform binding because Tint has no reflected layout.
- evidence: read
- severity: low
- fix:
- size: design
- cause: reflection resolves struct names and built-in spellings without type aliases
- confidence: sure

## Aliasing an entry-point struct drops its locations
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:26 (structBody)
- scenario: A whole module registered through the README's own-entry-point option declares `struct VertexInput { @location(0) position: vec2f }` and `alias Input = VertexInput;`, then uses `@vertex fn vs(v: Input)`. The type still declares location 0 to WebGPU, but reflection returns no vertex input for it, so the renderer cannot look up or supply the position attribute. A fragment result alias likewise loses the locations of its underlying output struct.
- evidence: read
- severity: low
- fix:
- size: function
- cause: entry-point IO lookup requires a direct struct name
- confidence: sure

## Fully erased pixels retain their pick IDs at a zero alpha threshold
- where: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:32 (fs)
- scenario: Run the opaque destination-out case in renderIds.browser.test.ts with the documented `{ minAlpha: 0 }` option. An opaque eraser leaves a destination multiplier of zero, but the shader tests `0 < 0` and writes a transparent ID fragment. The old ID survives on a fully transparent pixel, where renderIds promises no claim.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts
- size: line
- cause: erase comparison has no zero-alpha case
- confidence: sure

## Partial erasure can leave a pick ID above the threshold of the remaining paint
- where: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:32 (fs)
- scenario: Render a tagged box at alpha 0.6 with minAlpha 0.5 and cover it with a destination-out group at alpha 0.4. The box initially claims the ID, and its remaining color alpha is 0.36. The shader compares only the remaining fraction, 0.6, with 0.5, so it keeps the ID although the paint remaining there is below the frame threshold.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: destination multiplier substitutes for remaining destination alpha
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
