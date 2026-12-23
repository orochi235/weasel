## Deleted vertex buffers can still supply a draw's recorded layout
- where: packages/renderer/src/testing/recordedVertices.ts:40 (recordVertexState)
- scenario: Set an attribute pointer with a streaming buffer in the current VAO, upload its data, and delete the buffer before drawing with a replacement attribute. Deletion clears the ARRAY_BUFFER binding only. A draw can still list the deleted buffer through its old attribute slot, even though WebGL detaches the buffer from the current VAO on deletion.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: attribute bindings survive buffer deletion
- confidence: sure

## Disabled attributes still determine which uploads a draw consumed
- where: packages/renderer/src/testing/recordedVertices.ts:26 (boundBuffers)
- scenario: Set up two vertex streams in one VAO, then disable the optional attribute for a draw. The recorder still says the draw read that stream and finalizes its pending uploads against that layout. WebGL uses a constant attribute value for the disabled slot, so those uploads should remain pending for a later draw that enables it.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.test.ts
- size: function
- cause: attribute enable state is ignored
- confidence: sure

## Trim reference edges use a one-unit seam under scaled views
- where: packages/renderer/src/testing/trimClip.ts:84 (edgesOf)
- scenario: Pass a trimmed path with a numeric stroke width and a half-scale view, leaving the optional seam at its default. The renderer uses a two-world-unit seam to cover a screen pixel, while the helper uses one world unit. The returned triangle edges can excuse differences near a seam the renderer never drew and miss the edges it actually drew.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: default seam ignores the view transform
- confidence: sure

## A short reference buffer can make offCuts pass missing pixels
- where: packages/renderer/src/testing/trimClip.ts:126 (offCuts)
- scenario: Compare a full render readback with a reference missing its last row, such as a readback sliced to a smaller height. In the missing row, subtraction from undefined yields NaN. The ordinary tolerance check never rejects that input, and if the shorter buffer is passed first the missing row is skipped entirely. The comparator should reject unequal lengths before checking pixel differences.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: frame lengths are unchecked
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

<!-- done: 4 findings, files read: 10 -->
