## An upload through an unbound VAO’s buffer loses its known stride
- where: packages/renderer/src/testing/recordedVertices.ts:68 (recordVertexState)
- scenario: Configure an XY buffer in a VAO as in vertexUploads.test.ts, unbind the VAO, and update the same ARRAY_BUFFER before binding the VAO for the next draw. Reading the tracker immediately after the upload throws because the default layout has no pointer for that buffer. The VAO already supplies the only recorded stride, and binding it again without drawing still does not repair the upload.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/vertexUploads.ts
- size: function
- cause: stride lookup is limited to the VAO bound at upload time
- confidence: sure

## Draw attribution treats disabled vertex attributes as buffer consumers
- where: packages/renderer/src/testing/recordedVertices.ts:26 (recordVertexState)
- scenario: In a streaming-buffer test, set up two attributes and disable one to switch that input to its constant value for an intervening draw. The draw still consumes both entries in the recorder, so it finalizes a pending upload for the disabled input and can give it the intervening draw’s stride instead of the stride used by the next enabled draw. stagedVertices likewise consumes and discards the pending upload if the intervening draw uses a non-batch program.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recorderCtx.ts
- size: function
- cause: draw buffer membership ignores attribute enable state
- confidence: sure

## Deleting a vertex buffer leaves its pointer in the bound layout
- where: packages/renderer/src/testing/recordedVertices.ts:40 (recordVertexState)
- scenario: Set an attribute pointer on the default VAO, upload vertices, delete the buffer with that VAO still bound, then disable the input and draw with its constant value. WebGL clears the deleted buffer from the current VAO. The recorder leaves the deleted handle in the layout and exposes it through recordedDraw, so a reader can attribute a later draw to a buffer that was already detached. The layout also keeps the deleted handle alive until that pointer is replaced or the recorder is released.
- evidence: read
- severity: low
- size: function
- cause: deletion clears ARRAY_BUFFER binding but leaves current VAO references
- confidence: sure

## The edge oracle uses the identity-view cut seam for transformed strokes
- where: packages/renderer/src/testing/trimClip.ts:86 (edgesOf)
- scenario: Compare a world-sized curved stroke with an interior trim under a half-scale view. The renderer uses a seam of two world units and builds its end triangles with that seam. Calling edgesOf with the same view uses a seam of one unless the caller supplies a separate value. The comparison can excuse differences beside edges that were never rasterized and flag differences adjacent to the actual end triangles.
- evidence: read
- severity: low
- size: function
- cause: constant default seam ignores the view and ribbon measure
- confidence: sure

## Whole-trim comparisons can pass without exercising the clipped ribbon
- where: packages/renderer/src/testing/trimClip.ts:290 (wholeCases)
- scenario: If trim-clip eligibility regresses so that untrimmed and full-span strokes both fall back to tessellation, every wholeCases comparison still passes when their pixels match. The cases discard the program observations and therefore never verify that either render reached the cached-ribbon path whose full-span transition they test.
- evidence: read
- severity: medium
- size: line
- cause: pixel equality is checked without asserting the rendering route
- confidence: sure

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recordedVertices.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/stencilledOutline.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/trimRibbonEdges.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 5 findings, files read: 10 -->
