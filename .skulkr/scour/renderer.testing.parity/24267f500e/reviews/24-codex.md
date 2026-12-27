## A one-shot texture extent is exhausted before the fake sizes the texture
- where: packages/renderer/src/testing/fakeGpuDevice.ts:100 (fakeGpuDevice)
- scenario: Pass a generator yielding 64, 32, and 2 as the texture descriptor's size, using the iterable form supported by GPUExtent3D. The creation record gets all three values, but the returned texture has undefined width and defaults its height and depth to one. Both should describe the same 64×32×2 texture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the extent iterator is consumed first by recordedDescriptor and again by Array.from
- confidence: sure

## A write to a buffer owned by another device bypasses validation
- where: packages/renderer/src/testing/fakeGpuDevice.ts:90 (fakeGpuDevice)
- scenario: Open two fake devices, create an ordinary COPY_DST buffer on the first, then call the second device's queue.writeBuffer with that buffer and four bytes under a validation scope. The scope returns null. WebGPU rejects a queue write to a buffer owned by another device with a validation error.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a store lookup miss is treated like a lost device
- confidence: sure

## The recorder records STREAM_DRAW uploads with a zero usage enum
- where: packages/renderer/src/testing/glRecorder.ts:282 (recordedContext)
- scenario: The STREAM_DRAW bufferData calls in vertexUploads.test.ts and glRecorder.test.ts use gl.STREAM_DRAW. The recorder logs zero because its constants table omits STREAM_DRAW. The logged usage should be 0x88E0, so call assertions can distinguish streaming uploads from an invalid usage enum.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing STREAM_DRAW constant
- confidence: sure

## The recorder creates usable objects while its context is lost
- where: packages/renderer/src/testing/glRecorder.ts:418 (createGLRecorder)
- scenario: Dispatch webglcontextlost on the recorder canvas, then call createTexture, bindTexture, and isTexture before the restore. The recorder returns a handle and recognizes it as a texture while isContextLost is true. WebGL returns null from createTexture in this interval and cannot bind a texture. This lets context-loss tests accept resource creation attempted before restoration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dispatch checks stale handle arguments but ignores the context's current lost state
- confidence: sure

## Strided vertex reads consume pending uploads in the gaps between attributes
- where: packages/renderer/src/testing/drawnRanges.ts:57 (readRanges)
- scenario: Use the separate bufferSubData and drawArrays pattern in vertexUploads.test.ts with one vec2 attribute at byte offset 0 and stride 16. Put a separate eight-byte float upload at offset 8 for another layout. Drawing vertices 0 through 2 reads bytes 0–7, 16–23, and 32–39. The recorder uses the entire 0–39 span and consumes the offset-8 upload before the layout that uses it draws.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: a strided read is represented as one contiguous byte range
- confidence: sure

## Sparse element draws consume uploads to vertices their indices skip
- where: packages/renderer/src/testing/drawnRanges.ts:32 (indexSpan)
- scenario: Extend the indexed upload pattern in vertexUploads.test.ts with separate uploads for vertices 0–2, 3–5, and 6–8. Draw a triangle indexed by 0, 2, and 6, then draw the triangle at 3, 4, and 5. The first draw claims the middle upload because the index span is 0 through 6. The second draw then sees no new upload for its triangle.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts, packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: index extrema discard which vertices the draw actually references
- confidence: sure

## A one-byte overwrite forgets the other bytes of a pending upload word
- where: packages/renderer/src/testing/pendingUploads.ts:42 (uncovered)
- scenario: Upload a four-byte word as a Float32Array, with its bytes serving packed attributes. Patch byte 0 using bufferSubData with a one-byte Uint8Array. A draw whose enabled UNSIGNED_BYTE attribute starts at offset 1 still reads bytes 1–3 of the first upload, but uncovered discards all four bytes and the draw cannot claim that upload.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: byte-granularity overwrites are rounded outward to float boundaries
- confidence: sure

## Teardown lets a canceled frame's late GPU error fail the next case
- where: packages/renderer/src/testing/parityHarness.ts:366 (renderFrame)
- scenario: Start a frame on the shared device and closeBackends while its readback is pending. If an uncaptured error from that frame arrives after closeBackends cleared errors but before readback settles, requireUnclosed throws before the old frame drains the error. Open another pair and render on the shared device. The new frame takes the queued error and fails even if its own work succeeded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both frame completion paths check for closure before cleaning up the closing frame's errors
- confidence: sure

## A frame on a supplied GPU device misses uncaptured errors
- where: packages/renderer/src/testing/parityHarness.ts:352 (renderFrame)
- scenario: Supply a Backends pair with a separate GPUDevice, as the harness tests do with a fake. If rendering raises an uncaptured pipeline error on that device and the frame still completes, renderEach resolves successfully. Its record has no error listener because only openDevice subscribes, and the supplied device never went through that function.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: frame records and uncaptured-error subscriptions have different creation paths
- confidence: sure

## An empty mapped range is rejected inside an existing mapped range
- where: packages/renderer/src/testing/fakeMapping.ts:101 (getMappedRange)
- scenario: Map a 32-byte buffer and take getMappedRange(0, 32), then call getMappedRange(8, 0). The offset and size are aligned, and the zero-byte range shares no bytes with the first range. The fake throws an overlap error. The reverse request order has the same problem.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the interval overlap predicate assumes both ranges are nonempty
- confidence: likely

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

<!-- done: 10 findings, files read: 9 -->
