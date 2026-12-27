## Vertex range tracking credits uploads in gaps between attribute reads

- where: packages/renderer/src/testing/drawnRanges.ts:58 (readRanges)
- scenario: An enabled vec2 float attribute starts at byte 0 with stride 16. A two-vertex draw fetches bytes 0–7 and 16–23. A separate float upload to bytes 8–15 is credited to this draw because the recorder reports one contiguous range covering all 24 bytes. A later draw that reads those floats can then lose the upload.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: strided reads collapsed into a contiguous range
- confidence: sure

## Indexed draws credit uploads for skipped vertices

- where: packages/renderer/src/testing/drawnRanges.ts:34 (indexSpan)
- scenario: An indexed triangle uses vertices 0, 2, and 4. Separately uploaded vertex 1 lies between the minimum and maximum indices, so the recorder consumes its upload even though it was never fetched. A later draw using vertex 1 cannot be credited with that upload.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: indexed reads reduced to the lowest and highest indices
- confidence: sure

## Overwritten ambiguous uploads accumulate for the lifetime of a live buffer

- where: packages/renderer/src/testing/pendingUploads.ts:69 (pendingUploads.cover)
- scenario: Set up position and UV blocks with different strides on one buffer and repeatedly replace its Float32Array contents with bufferData. Overwritten uploads have no pieces but retain a null stride, so cover keeps them and consume also keeps them. The pending list and the work of scanning it grow per upload until the recorder resets, even though the buffer holds only its newest contents.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: settled ambiguity uses the same retention path as unresolved uploads
- confidence: sure

## A one-shot texture extent is exhausted before the fake computes its dimensions

- where: packages/renderer/src/testing/fakeGpuDevice.ts:98 (texture)
- scenario: Pass a generator yielding 64 and 32 as GPUTextureDescriptor.size. The descriptor snapshot consumes it, then Array.from reads the original again. The returned texture has undefined width and default height 1, while the recorded descriptor has the intended extent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: texture extent iterable read twice
- confidence: sure

## Queue writes to a buffer from another device silently pass validation

- where: packages/renderer/src/testing/fakeGpuDevice.ts:92 (writeBuffer)
- scenario: Open two fake devices, allocate a COPY_DST buffer on the first, and issue an aligned write through the second under a validation scope. The second device silently returns and pops null. A real WebGPU queue rejects a buffer from another device through validation, so the fake can hide stale-buffer reuse after device replacement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: foreign buffers share the lost-device no-op branch
- confidence: sure

## The WebGL recorder creates live resources while the context is lost

- where: packages/renderer/src/testing/glRecorder.ts:418 (createGLRecorder handler)
- scenario: Dispatch webglcontextlost on the recorder canvas, then call createTexture, bindTexture and isTexture before restoration. The fake returns a handle and reports true after binding it. A real lost context returns null from createTexture and cannot create or bind a live texture. This can let a context-loss test pass when code allocates too early.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only handles from older generations are rejected
- confidence: sure

## Releasing the shared device can leave an opening pair on a destroyed device

- where: packages/renderer/src/testing/parityHarness.ts:264 (releaseDevice)
- scenario: Start openBackends and hold its validation promise open, as the teardown test does. Call releaseDevice, then resolve validation with null. Release destroys the pair's device without invalidating the setup generation or disposing the pair, so openBackends can fulfill with renderers over the destroyed device. The pending setup should reject and release its contexts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: device release bypasses backend setup cancellation
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/coverageEdges.ts
packages/renderer/src/testing/drawnRanges.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/fakeMapping.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts
packages/renderer/src/testing/pendingUploads.ts

<!-- done: 7 findings, files read: 9 -->
