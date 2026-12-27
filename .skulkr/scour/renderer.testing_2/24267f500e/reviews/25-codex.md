## A null element-buffer upload throws in the recorder
- where: packages/renderer/src/testing/recordedVertices.ts:73 (writeIndices)
- scenario: Bind an element buffer, call the nullable three-argument `bufferData(ELEMENT_ARRAY_BUFFER, null, STATIC_DRAW)` overload, then continue setting up the buffer. The recorder calls `null.slice(0)` and aborts instead of recording the call without index data.
- evidence: read
- severity: medium
- size: line
- cause: nullable buffer data treated as a byte source
- confidence: sure

## Index uploads through copy targets are lost before the first element binding
- where: packages/renderer/src/testing/recordedVertices.ts:141 (writeBuffer)
- scenario: Allocate and fill an index buffer on COPY_WRITE_BUFFER with Uint16Array([0, 1, 2]), then bind it as ELEMENT_ARRAY_BUFFER and draw one triangle. With separate pending vertex writes for vertices 0–2 and 3–5, the recorder consumes both writes on the first draw because it never saved the index bytes. A later draw of vertices 3–5 can no longer report their upload.
- evidence: read
- severity: medium
- size: design
- cause: byte tracking starts only at writes through the element target
- confidence: sure

## Rewriting an index buffer after an unknown copy never restores precise draw tracking
- where: packages/renderer/src/testing/recordedVertices.ts:157 (copyBuffer)
- scenario: Initialize an element buffer, copy bytes from a staging buffer whose contents the recorder did not track, then replace every index with bufferSubData on ELEMENT_ARRAY_BUFFER. Draw the first triangle with independent vertex uploads for two triangles. The recorder consumes both uploads because the copy erased even the destination's known extent and the subsequent complete write cannot restore its contents.
- evidence: read
- severity: medium
- size: function
- cause: unknown copies discard destination allocation metadata
- confidence: sure

## A sparse indexed draw consumes uploads for vertices it skips
- where: packages/renderer/src/testing/recordedVertices.ts:89 (windowOf)
- scenario: Upload vertices for a mesh in separate writes and draw a triangle indexed by [0, 2, 4]. Pending uploads for vertices 1 and 3 are attributed to this draw too and disappear from a later draw that actually uses them.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts, packages/renderer/src/testing/drawnRanges.ts
- size: design
- cause: exact indices reduced to a minimum and maximum
- confidence: sure

## Deleting the current program drops its input mask while its draws still run
- where: packages/renderer/src/testing/recordedProgramState.ts:79 (recordAttributes.remove)
- scenario: Use a linked program that reads location 0, enable a second vertex buffer at location 1, delete the current program and draw before switching programs. The recorder still reports that program as current but forgets its input mask, so the draw consumes the second buffer's pending upload. The linked executable remains current and only fetches location 0.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedProgramState.ts, packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: linked input state removed before the current binding releases it
- confidence: sure

## Parenthesized layout expressions erase the recorder's shader input map
- where: packages/renderer/src/testing/vertexInputs.ts:54 (vertexInputs)
- scenario: Link a vertex shader with `layout(location = (1 + 2)) in vec2 position;` and query position. The parser stops at the inner closing parenthesis, sends an unbalanced expression to the integer reader, and falls back to assigning location 0 instead of 3.
- evidence: read
- severity: medium
- size: function
- cause: layout qualifier is closed at the first right parenthesis
- confidence: sure

## Class-backed WebGPU dictionaries stay live in a recorded descriptor
- where: packages/renderer/src/testing/recordedArg.ts:47 (copied)
- scenario: Use a class with public width and height fields as the size of a texture passed to the fake GPU. Change its width before creating another texture. The first recorded texture's size changes too, though the creation call took the earlier extent.
- evidence: read
- severity: medium
- size: design
- cause: every nonplain object is treated as a GPU handle
- confidence: sure

## GLSL ES 1.00 vertex attributes vanish from the recorder's linked input map
- where: packages/renderer/src/testing/vertexInputs.ts:61 (vertexInputs)
- scenario: Use a WebGL2 recorder to link a GLSL ES 1.00 vertex shader with `attribute vec2 position;` and `gl_Position = vec4(position, 0.0, 1.0);`. Even if position was bound before linking, lookup returns -1 and a draw consumes no upload for it. WebGL2 also accepts GLSL ES 1.00, where this is an active vertex attribute.
- evidence: read
- severity: medium
- size: line
- cause: input parser recognizes only the GLSL ES 3.00 storage qualifier
- confidence: sure

## A draw through a GPU buffer copy loses the original vertex upload
- where: packages/renderer/src/testing/recordedVertices.ts:150 (copyBuffer)
- scenario: Stage a triangle as a Float32Array in a vertex buffer, copy it into a second vertex buffer, then bind the second buffer's VAO and draw. The first draw that reads the staged triangle reports no upload. The copy only erases tracking in the destination and never carries the source upload through to it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts, packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: GPU copy tracking invalidates the destination without tracking the copied vertex bytes
- confidence: sure

## A draw consumes uploads written exclusively to vertex padding
- where: packages/renderer/src/testing/recordedVertices.ts:169 (draw)
- scenario: Configure a vec2 attribute with byte stride 16 and offset 0. Write two floats at offset 8, then draw two vertices. The draw consumes that write because it falls between the first and last attribute fetches, though both fetches skip those bytes. A later VAO using the other vec2 at offset 8 loses the upload.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts, packages/renderer/src/testing/drawnRanges.ts
- size: design
- cause: a strided attribute read is modeled as one contiguous byte interval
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
