## Upload stride depends on the last configured VAO until a draw occurs
- where: packages/renderer/src/testing/recordedVertices.ts:60 (recordVertexState)
- scenario: A streaming-buffer test configures one VAO to read xy records and another to read xyz records from the same buffer. After reset it binds the first VAO, uploads xy records, and calls createUploadTracker(recorder).uploads() to inspect the upload before drawing. It reads stride 3 even though the bound VAO uses stride 2. Drawing with the first VAO before reading changes the answer for the same upload.
- evidence: read
- severity: low
- size: function
- cause: upload layout defaults to a buffer-wide last pointer instead of the bound VAO's layout
- confidence: sure

## The recorder keeps a deleted bound vertex array active
- where: packages/renderer/src/testing/recordedVertices.ts:41 (recordVertexState)
- scenario: In a GL recorder test, configure the default VAO with buffer A, bind and configure a temporary VAO with buffer B, delete the temporary VAO while it is bound, and draw. WebGL restores the default VAO on deletion. recordedDraw reports buffer B, and subsequent vertexAttribPointer calls made before another bind also write into the deleted layout.
- evidence: read
- severity: low
- size: line
- cause: deletion of the current VAO is absent from the recorder's state transitions
- confidence: sure

## The CPU-reference test always reports zero clipped-program binds
- where: packages/renderer/src/testing/trimClip.ts:38 (paint)
- scenario: capCases compares a clipped zigzag with paint(..., false) and checks that rebuilt.programs is zero. If renderer routing starts ignoring trimClip for that stroke, it can render both copies through the same shader and pass the image comparison and the zero check. The useProgram probe is installed only for the clipped copy, so the reference reports zero even when it uses the clipped-ribbon program.
- evidence: read
- severity: medium
- size: function
- cause: the path-selection flag also disables observation of the selected path
- confidence: sure

## The even-odd stencil comparison can pass with both fills missing
- where: packages/renderer/src/testing/trimClip.ts:324 (stencilCases)
- scenario: In the case with even-odd fills on either side of the zigzag, a regression that skips those even-odd fills leaves both images showing only the stroke. The clipped-program count still comes from the stroke, the stroke satisfies the ink check, and the image comparison still passes. The test should establish that both fills actually painted so the stencil interaction occurs.
- evidence: read
- severity: medium
- size: function
- cause: the comparison shares the stencil fixtures and checks ink for the whole frame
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

<!-- done: 4 findings, files read: 8 -->
