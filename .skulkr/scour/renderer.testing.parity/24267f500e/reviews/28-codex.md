## A zero-byte buffer copy makes known indices appear unknown
- where: packages/renderer/src/testing/bufferContents.ts:29 (without)
- scenario: Allocate an element buffer with known indices, then call copyBufferSubData with size 0 and a destination offset inside the indices of a subsequent draw. The copy writes nothing, but without splits the destination's known range into two touching ranges. A subsequent read spanning that offset requires a single enclosing range and reports unknown indices, so the recorder falls back to treating the whole vertex buffer as read.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty interval splits known coverage
- confidence: sure

## Copying from an unallocated buffer overwrites the recorded destination
- where: packages/renderer/src/testing/bufferContents.ts:63 (fits)
- scenario: Bind a newly created buffer to COPY_READ_BUFFER without allocating it, then attempt a nonempty copy over an existing vertex upload. The copy in vertexUploads.test.ts uses this sequence. WebGL refuses the out-of-bounds source range and leaves the destination intact. The recorder treats the source as infinitely large, accepts the copy, and drops the covered upload from the next draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/vertexUploads.test.ts
- size: function
- cause: missing data store treated as unlimited capacity
- confidence: sure

## Drawing a copied upload can change the stride of an unrelated overwritten upload
- where: packages/renderer/src/testing/pendingUploads.ts:95 (hold)
- scenario: Write two nonoverlapping Float32Array ranges to an ARRAY_BUFFER before declaring any pointers, copy the first range to another buffer, and overwrite both source ranges with bytes. The two now-empty source entries share an unresolved stride record. Set up a float attribute on the copy and draw it. The first upload's record acquires the copy's stride and createUploadTracker now gives that same stride to the second upload, which never reached the copy and still has no layout.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: coalescing stride records for uploads that can still settle independently
- confidence: sure

## A deleted framebuffer can be bound again in the recorder
- where: packages/renderer/src/testing/glRecorder.ts:220 (apply)
- scenario: Create and bind a framebuffer, delete it, then bind the deleted handle. The binding query should remain null after the rejected bind, but the recorder returns the deleted handle as both read and draw framebuffer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: framebuffer deletion clears bindings without retiring the handle
- confidence: sure

## Device release retains listeners and records for non-shared devices
- where: packages/renderer/src/testing/parityHarness.ts:213 (releaseDevice)
- scenario: Render on a device supplied in a hand-built Backends as in parityHarness.test.ts, then finish the file with releaseDevice without calling closeBackends. The external device's listener and strong Map entry survive release. Its later errors still show up in takeErrors, and repeating this pattern with fresh live devices grows the map.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityDevices.ts
- size: function
- cause: release only drops the shared device record
- confidence: sure

## Uncaptured error listeners see a different event target than the fake device
- where: packages/renderer/src/testing/fakeGpuDevice.ts:214 (fakeErrors)
- scenario: Register an uncapturederror listener on fake.device that uses event.currentTarget to identify which device raised the error, then trigger the invalid pipeline path used in fakeGpuDevice.test.ts. The callback sees the private EventTarget, which has no queue or lost property and fails an identity check against fake.device. A real GPUDevice is itself the dispatch target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: device methods forward dispatch to a separate EventTarget instance
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/bufferContents.ts
packages/renderer/src/testing/contextGenerations.ts
packages/renderer/src/testing/coverageEdges.ts
packages/renderer/src/testing/drawnReads.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/fakeMapping.ts
packages/renderer/src/testing/glConstants.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityDevices.ts
packages/renderer/src/testing/parityHarness.ts
packages/renderer/src/testing/pendingUploads.ts

<!-- done: 6 findings, files read: 13 -->
