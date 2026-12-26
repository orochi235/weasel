## A draw claims separate uploads outside its vertex range
- where: packages/renderer/src/testing/recordedVertices.ts:81 (draw)
- scenario: Write two triangles with separate bufferSubData calls into consecutive ranges of one vertex buffer, then draw vertices 0–2 and 3–5 in successive calls using that VAO. The first draw claims both uploads and the second draw gets neither. If the first draw uses a different program from the batch, stagedVertices consequently misses the upload read by the batch.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: consumption keyed by buffer identity without a read range
- confidence: sure

## Deleting a buffer discards uploads still readable from an unbound VAO
- where: packages/renderer/src/testing/recordedVertices.ts:112 (recordVertexState.record)
- scenario: Set up an enabled attribute on a VAO and upload its triangle, unbind the VAO, then delete the buffer. The VAO retains its reference and can still draw from the buffer when rebound, but the recorder has dropped the upload even though it kept the VAO's attribute pointer.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: function
- cause: pending uploads dropped before VAO references are released
- confidence: sure

## A start cut at a corner gets the incoming tangent
- where: packages/renderer/src/testing/trimCutBands.ts:80 (trimCutBands)
- scenario: On an open path starting with a horizontal line of length 40 and continuing with a quadratic whose initial tangent is vertical, set the trim start to { length: 40 } and use a square cap. The band bases its curve outline on the horizontal segment the trim removed. Its chord lookup also stops at the chord arriving at the cut. The cap at the visible start faces back along the outgoing geometry, so the band can excuse differences on the wrong side of the corner.
- evidence: read
- severity: low
- size: function
- cause: both start and end cuts select the arriving direction
- confidence: sure

## Cut bands stay at the authored trim station when the ribbon uses insets
- where: packages/renderer/src/testing/trimCutBands.ts:77 (trimCutBands)
- scenario: Use a uniform open curve with an interior end trim and a ribbon built with a positive endInset, as for a stroke ending in an arrow. clipWindow subtracts that inset before drawing the end cap. The band's outlines and reach still center on the pre-inset point, so a curve-versus-chord mismatch at the actual cap can be reported as an off-cut mismatch.
- evidence: read
- severity: low
- size: function
- cause: ignores the ribbon's startInset and endInset
- confidence: sure

## The rebuilt cap band uses a Bézier tangent where the mesh uses a trimmed chord
- where: packages/renderer/src/testing/trimCutBands.ts:85 (trimCutBands)
- scenario: Cut a quadratic partway between flattening vertices. The rebuilt stroke replaces its endpoint with the exact curve point and expands the segment joining that point to the last retained flattening vertex. The band's rebuilt outline instead turns the cap to the instantaneous curve tangent. For butt or square caps, the two outlines have different angles, so the band used in the pixel comparison can include or exclude the wrong pixels even away from corners and with no insets.
- evidence: read
- severity: low
- fix: packages/stroke/src/trim/windowPolylines.ts
- size: function
- cause: approximates the rebuilt stroke's endpoint direction independently of its polyline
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

<!-- done: 5 findings, files read: 15 -->
