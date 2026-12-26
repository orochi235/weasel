## Changing the enabled attributes can leave a stale inferred stride
- where: packages/renderer/src/testing/recordedVertices.ts:56 (setEnabled)
- scenario: In the packed-block setup in vertexUploads.test.ts, enable both readers before uploading, then disable the four-float reader, disable the two-float reader, and re-enable only the four-float reader. The upload starts ambiguous and the first disable settles it at two floats. The tracker still returns two before the draw even though the only enabled reader takes four.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: function
- cause: provisional stride is pinned across enable changes
- confidence: sure

## A draw claims pending uploads outside the vertex range it reads
- where: packages/renderer/src/testing/recordedVertices.ts:81 (draw)
- scenario: Extend recorderCtx.test.ts's first-reader case by uploading vertices 0–2 for a non-batch draw and vertices 3–5 for a batch draw into the same bound buffer. Draw three vertices starting at 0 with the non-batch program, then three starting at 3 with the batch program. stagedVertices returns no batch vertices because the first draw consumed both uploads. Only the first upload overlaps that draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts, packages/renderer/src/testing/recorderCtx.test.ts
- size: design
- cause: consumption tracks buffer identity without vertex address ranges
- confidence: sure

## Deleting a buffer discards uploads still readable through an unbound VAO
- where: packages/renderer/src/testing/recordedVertices.ts:106 (record)
- scenario: Set up the VAO and float buffer as in recorderCtx.test.ts, upload, unbind the VAO, then delete the buffer. Bind the VAO again and draw. The unbound VAO retains its buffer attachment until detached, but pending.drop has already discarded the upload, leaving stagedVertices empty despite the draw reading those vertices.
- evidence: read
- severity: low
- size: design
- cause: deletion drops buffer data without accounting for retained VAO references
- confidence: sure

## Context loss leaves the recorder retaining abandoned program handles
- where: packages/renderer/src/testing/recordedProgramState.ts:7 (recordAttributes)
- scenario: Reuse one recorder for repeated renderer loss and restore cycles, as exercised in WebGLDevice.restore.test.ts. Attribute maps for programs linked before loss are keyed strongly, and the loss handler never clears them. The renderer can abandon those invalid handles without deleteProgram, so resetting the log between cycles still leaves their attribute state retained.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: program tables are omitted from context-loss cleanup
- confidence: sure

## A trim starting at a curved path's anchor uses the discarded side for its cut band
- where: packages/renderer/src/testing/trimCutBands.ts:77 (trimCutBands)
- scenario: Compare a butt-capped stroke on `M0 0 Q10 0 20 0 Q20 10 20 20` with `{start: 0.5, pace: 'anchor'}`, using the anchor-paced trim exercised by trimClip.test.ts. The visible run starts at (20,0) and goes vertically, so its start cap is horizontal. chordAt picks the incoming horizontal chord on the tie and pointAtLength also returns the incoming tangent. Both modeled caps are vertical, giving the comparison the wrong end outline.
- evidence: read
- severity: low
- size: function
- cause: chord and tangent lookup both break anchor ties toward the incoming segment
- confidence: sure

## The curved cut band models the rebuilt cap using a direction the rebuilt mesh does not use
- where: packages/renderer/src/testing/trimCutBands.ts:80 (trimCutBands)
- scenario: For an interior trim of the cubic S curve in capCases, the rebuilt stroke moves the cut vertex onto the curve and connects it to the next retained flattening vertex at a start cut, or the previous one at an end cut. That segment sets the cap angle. The band substitutes the analytic tangent, so its cap correspondence and drift estimate can overstate or understate how far the actual cap moved. offCuts then uses that estimate to classify pixel differences.
- evidence: read
- severity: low
- size: function
- cause: reference cap uses a curve tangent instead of the rebuilt terminal segment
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
