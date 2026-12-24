## Deleting the bound VAO leaves its layout active in recorded draws
- where: packages/renderer/src/testing/recordedVertices.ts:41 (recordVertexState)
- scenario: Configure an attribute in the default VAO, bind a different configured VAO, delete it while bound, and draw without rebinding. WebGL reverts to the default VAO on deletion, but recordedDraw still reports the deleted VAO's buffers.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: function
- cause: missing VAO deletion state transition
- confidence: sure

## A single recorded stride silently misdescribes packed attribute blocks
- where: packages/renderer/src/testing/recordedVertices.ts:74 (recordVertexState)
- scenario: Use one float VBO with tightly packed vec2 positions at its start and tightly packed vec4 colors at a later offset, specified with stride zero. Both layouts are valid on the same draw. The draw reader collapses them by buffer, so the upload tracker reports stride 4 for the entire upload, including the positions.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.ts
- size: design
- cause: one stride per buffer instead of per attribute
- confidence: sure

## Pixel comparison always reports zero clipped-program uses in the CPU reference
- where: packages/renderer/src/testing/trimClip.ts:38 (paint)
- scenario: If a renderer regression ignores the disabled trimClip flag and renders the capCases reference with the same shader as the candidate, rebuilt.programs still reports zero and the identical images pass. The program counter should observe the reference draw as well.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/trimClip.ts
- size: line
- cause: observation conditional on the requested mode
- confidence: sure

## Stencil padding adds visible stroke geometry to the aligned-stroke fixture
- where: packages/renderer/src/testing/stencilledEvenOdd.ts:24 (stencilledEvenOdd)
- scenario: The inner-stroke test in packages/renderer/src/drawPath.fillStroke.test.ts passes the padded notch to the renderer as the stroke path. The out-and-back contour has zero fill area, but its nonzero-length segments produce a doubled-width ribbon in drawPathStrokeStenciled. Clipping to the fill keeps the inner portion of that extra ribbon and can overdraw the original edge, which changes the result for translucent strokes. A fixture used for stroke comparisons needs to force stencil without changing the stroked outline.
- evidence: read
- severity: medium
- fix: packages/renderer/src/drawPath.fillStroke.test.ts, packages/renderer/src/drawClip.stencil.test.ts
- size: design
- cause: fill-neutral contour reused as stroke geometry
- confidence: sure

## Whole-trim browser cases accept two blank renders
- where: packages/renderer/src/testing/trimClip.ts:285 (wholeCases)
- scenario: If the renderer drops a full ribbon for both absent and whole trim, the two transparent frames compare equal for every shape. Each fixture has a visible stroke, so the test can require ink in the baseline before comparing.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.ts
- size: line
- cause: equality check without a visible baseline
- confidence: sure

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recordedVertices.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 5 findings, files read: 8 -->
