## Nested isolated opacity is applied after the outer alpha bias in the ID pass
- where: packages/renderer/src/draw/idFrame.ts:28 (composeMapping)
- scenario: Draw an opaque pickable rectangle in an isolated group with alpha 0.5, inside a second isolated group whose color matrix maps alpha to 0.5 × alpha + 0.3. The color reaches alpha 0.55. With minAlpha 0.5 the inner ID composite instead computes (0.5 × 1 + 0.3) × 0.5 = 0.4, drops the child's ID, and leaves the outer composite to use its fallback.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts, packages/renderer/src/shaders/idOutput.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: flattened color mappings move intermediate opacity and clamps past outer matrices
- confidence: sure

## Source-in tests the accumulated group's alpha against the last child's ID
- where: packages/renderer/src/draw/idComposite.ts:134 (ID_COMPOSITE_FRAG)
- scenario: Composite a source-in group over a destination at alpha 0.6. Within the group, draw an opaque rectangle with ID 1, then a coincident rectangle with ID 2 at alpha 0.6. At minAlpha 0.5, ID 2 wins inside the group before source-in runs. The composite keeps ID 2 based on the group's accumulated alpha of 1 multiplied by 0.6. The operator leaves only 0.36 of the top fragment's alpha, so it should fall below the cutoff and leave ID 1, whose opaque fragment reaches 0.6 under the operator.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idFrame.ts, packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: the child ID is selected before the destination-dependent alpha factor is known
- confidence: likely

## A group's transform shifts the documented world coordinates of custom shaders
- where: packages/renderer/src/draw/customShader.ts:234 (drawShader)
- scenario: Use the default vertex stage for a world-aligned grid shader that reads v_world, render with an identity view, and put its screen-space quad in a group translated 20 pixels. The quad stays at its specified screen bounds, but the grid samples world x minus 20 because both u_view and the inverse used for v_world come from the accumulated group transform. The documented world-to-screen view and world coordinate should stay the same at a fixed screen point, as they do for world-space gradients.
- evidence: read
- severity: medium
- size: line
- cause: group model transform is used as the world-space view
- confidence: likely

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

<!-- done: 3 findings, files read: 13 -->
