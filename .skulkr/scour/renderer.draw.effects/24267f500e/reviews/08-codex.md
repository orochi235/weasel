## Nested isolated groups can lose a visible child's pick ID
- where: packages/renderer/src/draw/idFrame.ts:28 (composeMapping)
- scenario: Put an opaque child with its own pick ID inside an isolated group at 50% opacity, then isolate that group inside an outer group whose color matrix doubles alpha. With minAlpha 0.75, the final color reaches full opacity, but the inner ID draw and composite use 0.5 and can lose the child's ID before the outer group composites.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts
- size: design
- cause: deferred mapping multiplies opacities outside all color matrices and omits intermediate clamps
- confidence: sure

## A nested eraser can leave its own pick ID behind
- where: packages/renderer/src/draw/idComposite.ts:135 (ID_COMPOSITE_FRAG)
- scenario: Inside an isolated group whose color matrix adds 0.25 to alpha, draw an opaque background with pick ID 1, then erase half its alpha with a destination-out group with pick ID 2. The visible contribution still belongs to ID 1. The ID pass instead tests owedAlpha on the eraser's zero source contribution, adds 0.25, and writes ID 2.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: function
- cause: deferred alpha mapping can promote an absent blend contribution into a claim
- confidence: sure

## Rectangular ID reads can cull a dilation that reaches the requested pixel
- where: packages/renderer/src/draw/idRender.ts:67 (drawIdFrame)
- scenario: Render a 1.6-by-100 CSS pixel surface at DPR 1. Its device scales are 1.25 horizontally and 1 vertically. Apply dilate with radius 15 to a filled rectangle spanning the surface's width and ending at y=30. A read at y=44 culls the group because its declared 16-device-pixel reach becomes 12.8 CSS pixels on both axes, plus one pixel of cull slack. A full ID read includes the dilated pixel at y=44.
- evidence: read
- severity: low
- size: line
- cause: horizontal device scale used for both cull axes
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

<!-- done: 3 findings, files read: 13 -->
