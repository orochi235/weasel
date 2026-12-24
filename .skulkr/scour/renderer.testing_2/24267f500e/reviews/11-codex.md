## An unrelated draw drops a pending batch vertex upload
- where: packages/renderer/src/testing/recorderCtx.ts:105 (stagedVertices)
- scenario: A recorder-backed test uploads to its batch vertex buffer, draws an indexed mesh with its own VAO, and then draws the batch using the previously uploaded vertices. The mesh draw clears the entire pending list, so the batch draw contributes no vertices to the result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending uploads cleared across unrelated buffers
- confidence: sure

## A disabled vertex attribute can consume an upload in the recorder
- where: packages/renderer/src/testing/recordedVertices.ts:74 (recordVertexState)
- scenario: A WebGL2 test configures a VAO with two vertex streams, disables the second attribute with disableVertexAttribArray, and draws using a generic constant for that attribute. The recorder still lists the disabled stream as a draw input and finalizes any pending upload to it, although the draw reads only the first stream.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recorded VAO layout ignores attribute enable state
- confidence: sure

## The stencil fixture adds a strokable contour to the outline
- where: packages/renderer/src/testing/stencilledEvenOdd.ts:29 (stencilledEvenOdd)
- scenario: The inner-stroke tests in drawPath.fillStroke.test.ts pass a notched path through this helper and stroke the result. The added contour traverses the first edge over a thousand times. It has zero fill area, but the stroke tessellator still sees that repeated edge. In a pixel comparison of an inner stroke with translucent paint, the fixture can change coverage or blending along the edge it was meant to preserve.
- evidence: read
- severity: low
- fix:
- size: design
- cause: forcing a fill strategy by changing shared stroke geometry
- confidence: likely

## The CPU reference's program-count assertion is hard-wired to zero
- where: packages/renderer/src/testing/trimClip.ts:37 (paint)
- scenario: If a renderer regression ignores the trimClip toggle and draws both versions with the trimmed-ribbon program, capCases still sees rebuilt.programs equal to zero because paint only installs the counter for clip=true. The pixel comparison can then compare the shader implementation to itself and pass.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: program instrumentation gated by the expected outcome
- confidence: sure

## Trim comparisons excuse discrepancies along ribbon geometry outside the window
- where: packages/renderer/src/testing/trimClip.ts:92 (edgesOf)
- scenario: In a multisampled zigzag comparison, suppose the shader leaks a sample just outside the trimmed span on the discarded portion of a ribbon edge. edgesOf supplies that discarded edge from the entire untrimmed mesh, so offCuts excuses the difference within its 0.75-pixel radius even far from either trim cut.
- evidence: read
- severity: low
- fix:
- size: function
- cause: edge allowances use the full ribbon instead of the clipped triangles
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
