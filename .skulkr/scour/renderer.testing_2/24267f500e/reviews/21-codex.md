## A draw consumes pending uploads outside its vertex range
- where: packages/renderer/src/testing/recordedVertices.ts:81 (draw)
- scenario: Upload two triangles with separate bufferSubData calls into consecutive slots of one position buffer. Draw vertices 0–2 with a path program and vertices 3–5 with the batch program. The first draw claims both uploads, so stagedVertices omits the second triangle even though the batch draw is the first draw to read that upload.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: pending uploads consumed by buffer identity alone
- confidence: sure

## Repeated overwritten uploads accumulate while the layout is unknown
- where: packages/renderer/src/testing/recordedVertices.ts:76 (write)
- scenario: A test repeatedly reallocates and uploads Float32 staging data on an ARRAY_BUFFER before setting up its VAO. Each bufferData call covers all previous data, but pendingUploads retains every overwritten upload with an unknown stride. Even trimming the live recorder calls array to a rolling window leaves the old data reachable through pending state until a draw, reset, or deletion.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: unresolved uploads retained strongly after overwrite
- confidence: sure

## Deleting a buffer discards uploads still referenced by an unbound VAO
- where: packages/renderer/src/testing/recordedVertices.ts:107 (recordVertexState.record)
- scenario: Configure and enable a position attribute on a VAO, upload its vertices, unbind the VAO, and delete the buffer handle. Bind the VAO again and draw. The VAO still references the buffer's storage, but the recorder dropped its pending vertex upload when the handle was deleted and reports no geometry.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: deletion treats a buffer's name and its referenced storage as one lifetime
- confidence: sure

## Program attribute tables survive renderer context loss and restoration
- where: packages/renderer/src/testing/recordedProgramState.ts:8 (recordAttributes)
- scenario: Repeatedly lose and restore the context of a renderer backed by createGLRecorder, resetting the recorder log between iterations. ContextResources.dropLost abandons programs without deleting them, so their synthetic handles and name tables stay strongly reachable in bindings and linked even though restoration creates fresh programs.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: program tables have no context-loss teardown
- confidence: sure

## A trim starting at a sharp curve anchor uses the arriving tangent for its cut band
- where: packages/renderer/src/testing/trimCutBands.ts:80 (trimCutBands)
- scenario: Use an open path with a horizontal cubic followed by a vertical cubic and trim from their shared anchor with start 0.5 at anchor pace. The rebuilt stroke starts along the vertical segment. pointAtLength selects the arriving horizontal tangent at the shared station, and chordAt also takes the previous chord at an exact vertex. The comparison gets a band around the wrong cap and can misclassify differences near the real one.
- evidence: read
- severity: low
- size: function
- cause: cut direction recovered from distance without start/end affinity
- confidence: sure

## A WebGL vertex upload through a copy binding is invisible to the tracker
- where: packages/renderer/src/testing/recordedVertices.ts:139 (recordVertexState.record)
- scenario: Configure a VAO to read an ARRAY_BUFFER, then bind the same buffer as COPY_WRITE_BUFFER and refresh its data using bufferSubData on that target. The next draw reads the refreshed vertices, but the recorder ignores the write and can attribute overwritten Float32 data to that draw. The upload tracker also omits the refresh.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: write tracking selects the target instead of the destination buffer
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
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 6 findings, files read: 15 -->
