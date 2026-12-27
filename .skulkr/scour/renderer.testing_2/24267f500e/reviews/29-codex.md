## A null index-buffer allocation throws inside the recorder
- where: packages/renderer/src/testing/recordedVertices.ts:69 (writeIndices)
- scenario: Bind an element buffer, call the nullable WebGL bufferData overload with null, then allocate its populated store later. The recorder passes null to sourceCopy, which dereferences it with slice, so the test cannot reach the later allocation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing nullable bufferData case
- confidence: sure

## An index upload through a copy target is invisible when the element binding comes later
- where: packages/renderer/src/testing/recordedVertices.ts:138 (writeBuffer)
- scenario: Upload Uint16Array indices [3, 4, 5] to a fresh buffer bound through COPY_WRITE_BUFFER, then bind that buffer to ELEMENT_ARRAY_BUFFER and draw. With separate pending vertex uploads for vertices 0–2 and 3–5, the recorder consumes both because it discarded the index upload before the element binding. Only the second upload is read by the draw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: index shadowing depends on the upload target at the time of the write
- confidence: sure

## A partial copy from unknown bytes makes a later known index rewrite unreadable
- where: packages/renderer/src/testing/recordedVertices.ts:146 (copyBuffer)
- scenario: Allocate an element buffer, copy index bytes into it from a source the recorder did not shadow, then replace those bytes with bufferSubData before drawing. copyBuffer deletes the entire destination shadow and writeIndices ignores the subsequent patch because the shadow is absent. The draw consumes pending vertex uploads outside the now-known index range.
- evidence: read
- severity: low
- fix:
- size: design
- cause: index validity tracked per buffer instead of per byte range
- confidence: sure

## Vertex data initialized through COPY_WRITE_BUFFER disappears from the upload tracker
- where: packages/renderer/src/testing/recordedVertices.ts:138 (writeBuffer)
- scenario: Allocate and initialize a fresh buffer with Float32Array data through COPY_WRITE_BUFFER, then bind it to ARRAY_BUFFER, configure its position pointer and draw. The earlier initialization never becomes a recorded upload, so both the upload tracker and recorded draw omit the vertex data.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: vertex upload classification uses previous bindings only
- confidence: sure

## A sparse indexed draw consumes uploads for vertices it skipped
- where: packages/renderer/src/testing/recordedVertices.ts:84 (windowOf)
- scenario: Adapt the two-range recorder test to upload vertices 0–2, 3–5 and 6–8 separately. Draw a triangle indexed by [0, 1, 6], then one indexed by [3, 4, 5] with another program. The first draw takes the middle upload because it fits within the minimum and maximum index, leaving the second draw with no upload to attribute to its program.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/drawnRanges.ts
- size: design
- cause: sparse index reads collapsed to a contiguous span
- confidence: sure

## A draw consumes uploads in gaps between strided attribute reads
- where: packages/renderer/src/testing/recordedVertices.ts:160 (draw)
- scenario: In a buffer of interleaved position and color records, upload the color for the middle of three vertices separately, then use a position-only program to draw all three vertices. The recorded range for the position input includes the tightly interleaved color bytes between its first and last fetch, so the color upload is already consumed when a second program draws using color.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/drawnRanges.ts
- size: design
- cause: strided fetches treated as one dense byte range
- confidence: sure

## Upload inspection assigns a per-vertex stride to mixed vertex and instance data
- where: packages/renderer/src/testing/recordedLayout.ts:52 (strideOf)
- scenario: Store vec2 positions and vec2 instance offsets in one buffer, with offsets 0 and 8 and both byte strides 16. Give the instance attribute divisor 1. The upload tracker returns stride 4 and describes each record as one vertex even though one attribute advances by instance and the other by vertex. The layout has no single logical vertex stride under the helper's contract.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: stride inference ignores attribute divisors
- confidence: sure

## Deleting the current program loses its input layout before the next draw
- where: packages/renderer/src/testing/recordedProgramState.ts:79 (recordAttributes.remove)
- scenario: Link and select a program reading only location 0, leave a second array enabled at location 1, then delete the selected program and draw before selecting another. The recorder still returns that handle from CURRENT_PROGRAM but has dropped its linked inputs, so the draw consumes uploads from location 1 as well. The selected executable and its input layout should survive until it is deselected.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/glRecorder.ts
- size: design
- cause: immediate removal of a program's linked state despite deferred deletion
- confidence: sure

## Foreign-realm WebGPU descriptor dictionaries stay live in the recording
- where: packages/renderer/src/testing/recordedArg.ts:41 (copied)
- scenario: In the fake GPU pass-descriptor test, supply a color attachment or its RGBA dictionary created in an iframe, then change its clear value for a second pass. The foreign Object.prototype fails the local plain-object test, so the first recorded pass sees the later mutation. Same-realm dictionaries are snapshotted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: realm-sensitive plain-object detection
- confidence: sure

## Parenthesizing a location expression makes the recorder lose the shader's inputs
- where: packages/renderer/src/testing/vertexInputs.ts:53 (vertexInputs)
- scenario: Change the macro in the recorder's location-expression test from POS = 2 to POS = (2). After expansion, layout(location = (2) + 1) is truncated at the inner closing parenthesis. The parser falls back to unknown inputs, and getAttribLocation returns an inferred location instead of the declared location 3.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the first closing parenthesis is taken as the end of the whole layout qualifier
- confidence: sure

## A zero-byte copy discards known indices
- where: packages/renderer/src/testing/recordedVertices.ts:146 (copyBuffer)
- scenario: Bind a populated index buffer to COPY_WRITE_BUFFER and an allocated staging buffer without an index shadow to COPY_READ_BUFFER. Call copyBufferSubData with size 0, then draw with the original index buffer. The copy writes no bytes, but it deletes the destination shadow, so the draw consumes vertex uploads outside its known index range.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty copies run the unknown-source invalidation path
- confidence: sure

## Two valid names for the first uniform array element mint different recorded locations
- where: packages/renderer/src/testing/recordedProgramState.ts:120 (recordUniforms.location)
- scenario: On a linked program with a uniform array `u_weights`, query `u_weights` and `u_weights[0]`, then match a write by the recorded location of the first element. Both lookup spellings address the same element in WebGL, but the recorder generates distinct tokens, so an assertion against the other spelling misses the write.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: uniform locations keyed by raw lookup spelling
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

<!-- done: 12 findings, files read: 16 -->
