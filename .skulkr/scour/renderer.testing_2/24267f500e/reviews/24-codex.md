## Disjoint draws consume uploads outside their vertex range
- where: packages/renderer/src/testing/recordedVertices.ts:81 (draw)
- scenario: With the shared buffer and two-float attribute used by the staged-vertices tests, upload vertices 0–2 and 3–5 separately. Draw 0–2 with the path program, then draw 3–5 with the batch program. The first draw consumes both uploads because it uses the buffer, so stagedVertices omits the batch vertices. Only the upload intersecting the first draw's reads should be assigned to it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts, packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: draw consumption keyed only by buffer
- confidence: sure

## A draw can replace the stride of an upload already overwritten
- where: packages/renderer/src/testing/recordedVertices.ts:87 (draw)
- scenario: Upload to a streaming buffer under a VAO with two enabled, incompatible attribute strides. Bind another VAO that reads this buffer as packed XY, replace the entire buffer with XY data, and draw with the second VAO. The old upload stays pending for stride inference but has no surviving bytes. The draw assigns its two-float stride to both uploads, so createUploadTracker reports the first upload as unambiguously two-float even though its only associated layout was ambiguous.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: function
- cause: draw assigns its stride even to uploads with no surviving bytes
- confidence: sure

## A draw claims uploads for attributes its program does not use
- where: packages/renderer/src/testing/recordedVertices.ts:84 (draw)
- scenario: Share a VAO between a position-only path program and a batch program that also reads a second attribute. Keep both attributes enabled and upload to their separate buffers. Draw first with the path program, then with the batch program. The recorder consumes the second buffer's upload on the path draw, even though only the batch program reads that attribute. stagedVertices then loses the upload.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts, packages/renderer/src/testing/recordedProgramState.ts, packages/renderer/src/testing/glRecorder.ts
- size: design
- cause: draw checks enabled pointers without checking linked program inputs
- confidence: sure

## Linked attribute locations survive a recorder context loss
- where: packages/renderer/src/testing/recordedProgramState.ts:8 (recordAttributes)
- scenario: Extend the recorder's existing loss-and-restore test with a program linked with position at index 3. Reset the call log and dispatch loss and restore on the recorder canvas. Asking for the old handle's attribute location still returns 3, and the recorder's maps retain that handle across further restores. The old program's attributes should become invalid along with the old texture and framebuffer state.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedProgramState.ts, packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: attribute tables have no context-loss reset
- confidence: sure

## A start cut at a flattened vertex uses the incoming chord for its band
- where: packages/renderer/src/testing/trimCutBands.ts:20 (chordAt)
- scenario: Build a square-cap ribbon for the open path M0 0 L40 0 Q40 20 80 40 and trim it with start at length 40. The clipped ribbon's start cap follows the first chord of the quadratic, but chordAt selects the horizontal segment ending at the cut. The comparison uses the wrong clipped outline and drift, so it can excuse differences near an outline that was never drawn.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimCutBands.ts
- size: function
- cause: identical chord selection at start and end cuts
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
