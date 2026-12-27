## Vertex data uploaded before the first ARRAY_BUFFER bind disappears from the draw log
- where: packages/renderer/src/testing/recordedVertices.ts:138 (writeBuffer)
- scenario: Allocate and fill a Float32Array vertex buffer through COPY_WRITE_BUFFER, then bind it as ARRAY_BUFFER, set and enable its pointer, and draw. The draw reads the uploaded data, but recordedDraw reports no upload because the initial write occurred before the buffer entered vertexBuffers.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: upload eligibility depends on bind history at write time
- confidence: sure

## Buffer copies erase destination upload attribution without transferring source attribution
- where: packages/renderer/src/testing/recordedVertices.ts:146 (copyBuffer)
- scenario: Upload positions to an ARRAY_BUFFER staging buffer, copy them into a second buffer with copyBufferSubData, and draw from the second buffer. The draw reads the copied upload for the first time, but recordedDraw returns no upload from that copy because pending state stays on the staging buffer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: copy updates destination coverage only
- confidence: sure

## Index data copied from a staging buffer loses its known index range
- where: packages/renderer/src/testing/recordedVertices.ts:138 (writeBuffer)
- scenario: Upload Uint16Array indices to a COPY_READ_BUFFER, allocate the index buffer using ELEMENT_ARRAY_BUFFER, and copy the indices into it. A drawElements using indices 0, 1, and 2 then also consumes a separate pending upload for vertices 3 through 5. The staging bytes were available in the log, but the recorder discarded them and falls back to treating all vertex bytes as read.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: byte capture is restricted to already recognized index buffers
- confidence: sure

## WebGPU descriptors with class-based dictionaries retain live mutable fields
- where: packages/renderer/src/testing/recordedArg.ts:47 (copied)
- scenario: Pass beginRenderPass an ordinary descriptor whose color attachment uses a class instance with public r, g, b, and a fields as clearValue. Change its r field for a second pass. WebGPU reads the color fields on each call, but the fake's first recorded pass reports the second pass's clear color.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dictionary copying relies on plain-object prototypes
- confidence: sure

## Deleting the current GL program immediately drops its recorded vertex inputs
- where: packages/renderer/src/testing/recordedProgramState.ts:79 (recordAttributes.remove)
- scenario: Use a program that reads enabled attribute 0 while the VAO also has an enabled and freshly uploaded attribute 1 for another program. Delete the current program and draw before switching programs. WebGL keeps the deleted program current and reads only attribute 0. The recorder still reports that program as current but has dropped its inputs, so it consumes attribute 1's upload as well.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/glRecorder.ts, packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: deletion clears link state before the current binding releases the program
- confidence: sure

## A parenthesized layout macro makes every vertex input unknown
- where: packages/renderer/src/testing/vertexInputs.ts:54 (vertexInputs)
- scenario: Link a GLSL ES 3 vertex shader using `#define POS (1 + 2)` and `layout(location = POS) in vec2 a_position;`. After macro expansion the parser treats the inner closing parenthesis as the end of layout. The input map falls back to guessed locations and getAttribLocation can return 0 for the explicitly assigned location 3.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: qualifier parsing stops at the first closing parenthesis
- confidence: sure

## Indexed draws consume uploads for vertices skipped by the index list
- where: packages/renderer/src/testing/recordedVertices.ts:84 (windowOf)
- scenario: Write separate Float32Array uploads for vertices 0 through 2 and 3 through 5. Draw a triangle with known indices [0, 2, 6], where vertex 6 was also initialized. The draw consumes the pending upload for vertices 3 through 5, even though it reads none of those vertices. A later draw of [3, 4, 5] then reports no fresh upload for them.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/drawnRanges.ts
- size: design
- cause: a minimum and maximum replace the selected vertices
- confidence: sure

## The upload tracker reports an unbound vertex upload that WebGL rejects
- where: packages/renderer/src/testing/recordedVertices.ts:131 (write)
- scenario: Unbind ARRAY_BUFFER after a draw, then issue bufferSubData on that target by mistake. WebGL rejects the write. The recorder stores the Float32Array as an upload anyway, and createUploadTracker.uploads throws a missing-pointer error over the phantom write, even if every actual upload has a known stride.
- evidence: read
- severity: low
- fix:
- size: line
- cause: upload registration proceeds without a bound buffer
- confidence: sure

## The trim comparison counts zero-work calls as evidence the trim shader drew
- where: packages/renderer/src/testing/trimClip.ts:63 (paint)
- scenario: A clipped frame issues a zero-count draw with the trim program, then draws the actual stroke using the rebuilt route. The comparison can pass both its pixel check and its programs check because the wrapper counts the zero-count draw as a shader execution. Zero-instance calls have the same problem.
- evidence: read
- severity: low
- fix:
- size: function
- cause: program accounting ignores draw counts
- confidence: sure

## The even-odd stencil comparison can pass without either fill using the stencil
- where: packages/renderer/src/testing/trimClip.ts:378 (stencilCases)
- scenario: If the tessellator resolves the padded rectangles into ordinary triangles, both rectangles still ink their probes and both comparison frames still agree. The test passes without checking stencil interaction between the trimmed stroke and either fill. The renderer's testing guidance calls for pinning this premise with draw accounting.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fill probes establish coverage only
- confidence: sure

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recordedArg.ts
packages/renderer/src/testing/recordedLayout.ts
packages/renderer/src/testing/recordedProgramState.ts
packages/renderer/src/testing/recordedVertices.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/sameGpu.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/stencilledOutline.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/trimCutBands.ts
packages/renderer/src/testing/trimRibbonPolygons.ts
packages/renderer/src/testing/vertexInputs.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 10 findings, files read: 16 -->
