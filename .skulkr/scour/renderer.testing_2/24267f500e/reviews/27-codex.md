## Render pass snapshots alias descriptor dictionaries from another realm
- where: packages/renderer/src/testing/recordedArg.ts:27 (isPlain)
- scenario: Pass an iframe-created attachment dictionary with a mutable clearValue to the fake device's beginRenderPass, then change clearValue for the next pass → the earlier pass shows the new color. The dictionary's prototype differs from the recorder's Object.prototype, so the copy returns the entire attachment by identity. The earlier pass should retain its original color and preserve the view handle by identity.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: GPU handles and descriptor dictionaries distinguished by local prototype identity
- confidence: sure

## Relinking reads shader text that has never been compiled
- where: packages/renderer/src/testing/recordedProgramState.ts:73 (recordAttributes.link)
- scenario: Compile and link a vertex shader with its position at location 0. Set replacement source moving position to location 2, then relink before compiling the replacement → the recorder reports location 2 and excludes the enabled location-0 buffer from draw attribution. The link should keep using the compiled shader at location 0.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/glRecorder.ts
- size: design
- cause: submitted shader text doubles as the last compiled shader
- confidence: sure

## Deleting a current program immediately loses its draw input mask
- where: packages/renderer/src/testing/recordedProgramState.ts:79 (recordAttributes.remove)
- scenario: Draw with a linked current program that uses location 0 while the VAO also has location 1 enabled for another program. Delete the current program, stage separate uploads for both locations, and draw again before switching programs → the recorder attributes both uploads to the still-current program. The program remains current and should keep reading only location 0 until it is replaced.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/glRecorder.ts, packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: link state removed before deferred program deletion takes effect
- confidence: sure

## Vertex data uploaded through a copy target before the first array bind disappears
- where: packages/renderer/src/testing/recordedVertices.ts:142 (writeBuffer)
- scenario: Initialize a fresh buffer with Float32Array data via COPY_WRITE_BUFFER, bind it to ARRAY_BUFFER for the first time, configure an attribute, and draw → neither the upload tracker nor the draw sees the upload. Both should recognize the data after the buffer becomes a vertex source.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: vertex upload tracking starts only after the first ARRAY_BUFFER bind
- confidence: sure

## Index data uploaded through a copy target before the first element bind is lost
- where: packages/renderer/src/testing/recordedVertices.ts:141 (writeBuffer)
- scenario: Initialize an index buffer containing [3, 4, 5] through COPY_WRITE_BUFFER before its first ELEMENT_ARRAY_BUFFER bind. With separate pending uploads for vertices 0–2 and 3–5, draw those indices → the recorder consumes both uploads because index bytes are unknown to it. Only the upload for 3–5 should be consumed.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: byte tracking starts only after the first element-array write
- confidence: sure

## A draw consumes uploads for unreferenced vertices between sparse indices
- where: packages/renderer/src/testing/recordedVertices.ts:89 (recordVertexState.windowOf)
- scenario: Upload vertex ranges separately into a shared buffer. Draw one triangle indexed [0, 1, 8] with a pending upload for vertices 2–7 → the recorder consumes that pending upload on the first draw, leaving nothing to attribute when a second program actually draws vertices 2–7. The indexed draw should consume only uploads touched by its actual indices.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/drawnRanges.ts
- size: design
- cause: actual index set replaced with a contiguous minimum-to-maximum span
- confidence: sure

## GLSL ES 1.00 vertex attributes disappear from the linked program
- where: packages/renderer/src/testing/vertexInputs.ts:61 (vertexInputs)
- scenario: Link a WebGL 2 program using a GLSL ES 1.00 vertex shader with `attribute vec2 position;` and a matching fragment shader. Bind position to location 0 before linking → the recorder returns -1 for position and excludes location 0 from draw attribution. GLSL ES 1.00 uses `attribute` for the same vertex input, so the bound location should be recognized.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parser recognizes only the GLSL ES 3.00 input qualifier
- confidence: sure

## A draw consumes updates to interleaved fields that its program does not read
- where: packages/renderer/src/testing/recordedVertices.ts:169 (draw)
- scenario: Use a 16-byte vertex stride with position at byte 0 and an auxiliary vec2 at byte 8. Update only the auxiliary field of vertex 0. Draw multiple vertices with a program whose only input is position, then draw with a program that also reads the auxiliary field → the first draw consumes the auxiliary update because its position range spans from byte 0 through the last position. The second draw should get the update.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/drawnRanges.ts
- size: function
- cause: contiguous byte ranges include gaps between strided attribute fetches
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

<!-- done: 8 findings, files read: 16 -->
