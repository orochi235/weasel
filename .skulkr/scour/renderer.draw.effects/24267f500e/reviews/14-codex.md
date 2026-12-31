## A shader command can inherit an omitted color uniform from a registered paint
- where: packages/renderer/src/draw/customShader.ts:262 (drawShader)
- scenario: Use the same program for a registered path paint and a shader command, as in customShader.uniformCache.test.ts. Have the fragment read u_colorBias. Draw the paint in a group with a nonzero color bias, then draw the shader with an empty uniforms map. The paint binder wrote u_colorBias directly, so resetOmittedUniforms has no entry for it and drawShader leaves it live. The shader command promises that omitted custom uniforms read as zero.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts
- size: function
- cause: direct paint uniform writes bypass omission tracking
- confidence: sure

## Nested isolation can lose a visible child's pick ID when an outer matrix boosts alpha
- where: packages/renderer/src/draw/idFrame.ts:29 (composeMapping)
- scenario: Put an opaque child with pickId 7 inside an isolated group at alpha 0.25, inside another isolated group whose color matrix doubles alpha. Leave both group IDs absent and request minAlpha 0.4. The color composites first reduce alpha to about 0.25 and then double it to about 0.5. The ID path instead doubles the original alpha, clamps it to 1 and then scales by 0.25. Both the child draw and the inner ID composite reject the pixel, leaving the outer composite without the child's ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/shaders/idOutput.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: collapsing successive clamped color mappings and opacity operations into one mapping changes their order
- confidence: sure

## A zero picking threshold still excludes very faint paint inside an isolated group
- where: packages/renderer/src/draw/idFrame.ts:53 (claimsFrom)
- scenario: Draw a tagged opaque child through an isolated group's color matrix that reduces alpha to 0.0000005 but leaves RGB unchanged. Request minAlpha 0 and leave the group ID absent. The child is rejected by the hard-coded 0.000001 floor. The composite's shows predicate accepts its positive mapped alpha but finds no child ID, so the result is 0. The API admits every positive alpha at minAlpha 0.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/idOutput.ts
- size: design
- cause: a fixed positive floor substitutes for a strict zero comparison
- confidence: sure

## A texture passed to a numeric shader uniform silently bypasses type validation
- where: packages/renderer/src/draw/customShader.ts:57 (setUniform)
- scenario: Replace a registered shader whose u_input was a sampler with one declaring u_input as float. An existing command can still typecheck with its registered texture handle in uniforms.u_input. The texture branch uploads the image and the backend ignores the bind, so the shader reads its existing numeric value. The numeric branches detect the corresponding declaration mismatch and raise a development error, as setUniform documents for refused types.
- evidence: read
- severity: low
- fix:
- size: function
- cause: texture branches never validate the declared uniform type
- confidence: sure

## An ID mask cannot select unclaimed pixels through its documented predicate
- where: packages/renderer/src/draw/idRender.ts:133 (idMask)
- scenario: Read a frame containing a tagged shape on an empty background and call idMask with id => id === 0 to select the background. The predicate never receives any of the buffer's zero IDs, so the mask contains only zeros. The helper promises a 1 wherever include accepts the stored ID.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero IDs are filtered before the caller's predicate
- confidence: sure

## Files read

packages/renderer/src/draw/customShader.ts
packages/renderer/src/draw/drawContext.ts
packages/renderer/src/draw/drawTriangles.ts
packages/renderer/src/draw/effects.ts
packages/renderer/src/draw/flattenTolerance.ts
packages/renderer/src/draw/flushBatch.ts
packages/renderer/src/draw/foldColor.ts
packages/renderer/src/draw/glyphArea.ts
packages/renderer/src/draw/gradient.ts
packages/renderer/src/draw/groupEffects.ts
packages/renderer/src/draw/idComposite.ts
packages/renderer/src/draw/idFrame.ts
packages/renderer/src/draw/idRender.ts

<!-- done: 5 findings, files read: 13 -->
