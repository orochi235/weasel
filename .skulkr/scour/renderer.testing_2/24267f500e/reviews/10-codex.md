## An unused attribute pointer can make a draw claim an unrelated upload
- where: packages/renderer/src/testing/recordedVertices.ts:74 (recordVertexState)
- scenario: Configure pointers for two buffers in a VAO, then disable the second attribute before drawing with a constant value for that slot. The draw includes the second buffer in its recorded inputs and consumes that buffer's pending uploads. A later draw that enables the attribute can no longer resolve those uploads against its layout.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.test.ts
- size: function
- cause: pointer definitions are treated as enabled attributes
- confidence: sure

## A reset can leave upload tracking with the stride of the wrong VAO
- where: packages/renderer/src/testing/recordedVertices.ts:60 (recordVertexState)
- scenario: Configure one buffer with a two-float layout in VAO A and a three-float layout in VAO B, then bind A and reset the recorder. Upload to the shared buffer and inspect with createUploadTracker before drawing. The tracker reports three floats per vertex even though A is current. Drawing afterward changes the same upload's reported stride to two.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.test.ts
- size: function
- cause: stride lookup uses the buffer's last pointer across VAOs
- confidence: sure

## The rebuilt-stroke program assertion always passes
- where: packages/renderer/src/testing/trimClip.ts:38 (paint)
- scenario: capCases passes false for the rebuilt frame and checks that it did not select the trim shader. If the renderer regresses and ignores the trimClip flag, both frames can use the same shader and match pixel for pixel. The rebuilt frame still reports zero because only the clipped frame installs the useProgram counter.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: instrumentation depends on the expected outcome
- confidence: sure

## The stencil-forcing fill fixture adds a visible stroke contour
- where: packages/renderer/src/testing/stencilledEvenOdd.ts:24 (stencilledEvenOdd)
- scenario: The inner-aligned notch case in drawPath.fillStroke.test.ts strokes the padded result. The added backtracking contour has zero fill area but still has nonzero stroke width along the first edge, changing the stroke geometry and adding overdraw to a fixture meant to change the fill route.
- evidence: read
- severity: low
- fix: packages/renderer/src/drawPath.fillStroke.test.ts
- size: design
- cause: the synthetic fill contour is also passed to stroke tessellation
- confidence: sure

## Multisample comparisons can pass on a single-sample drawing buffer
- where: packages/renderer/src/testing/trimClip.ts:31 (paint)
- scenario: The multisample browser suite calls capCases(true), paintCases(true), and metricCases(true). If a browser creates a context without antialiasing despite the request, the helpers still run and label the result multisampled. They also grant the wider multisample edge tolerance to the single-sample output.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: requested antialiasing is never checked against the drawing buffer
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
