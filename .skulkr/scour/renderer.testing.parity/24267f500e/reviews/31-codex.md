## A zero-byte copy makes known index data unreadable
- where: packages/renderer/src/testing/bufferContents.ts:116 (copy)
- scenario: Extend the zero-byte copy case in bufferContents.test.ts to copy zero bytes into offset 2 of its six-byte index buffer. `without` splits the known interval [0, 6) into touching intervals [0, 2) and [2, 6). The next draw cannot read all six bytes as a single known interval and falls back to consuming both vertex uploads. A zero-byte copy should leave the known index window intact and the draw should report only FIRST.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty range splits known coverage
- confidence: sure

## Overwritten uploads can inherit the stride of a surviving copy in a different buffer
- where: packages/renderer/src/testing/pendingUploads.ts:105 (hold)
- scenario: In the staging-copy flow from bufferContents.test.ts, make the source an ARRAY_BUFFER with no pointers yet. Upload A, copy A to a second buffer with no pointers, then replace the source with float upload B and replace it again with a numeric allocation. A and B have no bytes left in the source and both strides are unsettled, so B is merged into A. Set a three-float pointer on the copy and draw it, then set a two-float pointer on the source. The copy's draw settles A to three, which B inherits through the merge instead of settling to two from the source layout. B never existed in the copy.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/uploadStrides.ts
- size: design
- cause: coalescing local tombstones with uploads still live in another buffer
- confidence: sure

## A deleted framebuffer can be rebound
- where: packages/renderer/src/testing/glRecorder.ts:220 (apply)
- scenario: Extend the framebuffer binding tests to bind a fresh framebuffer after deleting the old one and then call bindFramebuffer with the old handle. The old handle replaces the fresh read and draw bindings, and the binding queries return it. A deleted framebuffer cannot be bound again and the fresh bindings should survive the rejected call.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: framebuffer deletion clears bindings without invalidating the handle
- confidence: sure

## A deleted vertex array can be rebound as an empty array
- where: packages/renderer/src/testing/glRecorder.ts:232 (handler)
- scenario: Set up the default array's vertex pointers, create and delete a second VAO, then try to bind that deleted VAO before drawing. The recorder accepts the handle and recordVertexState creates an empty layout for it, so the draw misses the default array's pending uploads. WebGL rejects the deleted VAO and continues using the default array.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: vertex array deletion never marks the handle dead
- confidence: sure

## Reusing an external parity device across cases accumulates loss callbacks
- where: packages/renderer/src/testing/parityDevices.ts:37 (listen)
- scenario: Reuse one externally supplied device with renderEach, following the hand-built pair used by parityHarness.test.ts, and await closeBackends between cases. Each close aborts the event listener and removes the record. The next frame adds another reaction to the same pending gpu.lost promise. Each old reaction still captures its record and remains queued until the device is lost, so the listener bookkeeping grows with every case on a healthy device.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a new non-removable promise reaction for each record
- confidence: sure

## Releasing the harness after device loss leaves the lost device and its errors in the registry
- where: packages/renderer/src/testing/parityDevices.ts:137 (destroySharedDevice)
- scenario: Open the shared device, call lose('unknown') as in parityHarness.test.ts, wait for the loss handlers, then call releaseDevice before taking errors. The loss clears shared and keeps the record because it has an unread error. Release clears latest but returns without dropping the record. The next takeErrors reports the prior file's loss, and the registry retains the old device until another cleanup takes it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityHarness.ts
- size: function
- cause: teardown can only identify the current opening
- confidence: sure

## Reporting a completed comparison can drain a newer frame's errors
- where: packages/renderer/src/testing/parityHarness.ts:356 (errorsBehind)
- scenario: Keep a successful renderBoth result, then start another render on the same device. Extend the held readback case in parityHarness.test.ts so the new frame raises an uncaptured error and pauses at mapping. Report the earlier result before finishing the map. Its report throws with the newer frame's error, and the newer frame then succeeds because the report spliced its error out.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityDevices.ts
- size: design
- cause: reports and frames destructively read the same device-wide error queue
- confidence: sure

## Fake GPU error events identify a private event target as the device
- where: packages/renderer/src/testing/fakeGpuDevice.ts:214 (fakeErrors)
- scenario: Extend the fakeGpuDevice.test.ts uncaptured-error listener to read event.currentTarget during the callback, for example to route errors from two devices by identity. Both native-style dispatch and the fake's own raised errors dispatch on the private EventTarget, so event.target and event.currentTarget fail an identity check against fake.device. An event delivered by a GPUDevice should identify that GPUDevice.
- evidence: read
- severity: low
- fix:
- size: function
- cause: event dispatch uses an object other than the exposed device
- confidence: sure

## A thin cap triangle makes an internal stroke seam count as an outline
- where: packages/renderer/src/testing/coverageEdges.ts:84 (coverageEdges)
- scenario: Pass a ribbon quad [0, -10, 20, -10, 20, 0, 0, 0] and a shallow adjoining cap triangle [0, 0, 20, 0, 10, 0.002]. The stroke trim helper already passes transformed ribbon and cap polygons to coverageEdges. The triangle passes coverOf, but the probe at y = 1/256 lies beyond its tip, so the entire shared base at y = 0 is returned. In the middle of the base the union covers both sides, so that seam should contribute no edge to the mask that excuses pixel mismatches.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed-distance probes can step past the adjoining polygon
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

<!-- done: 9 findings, files read: 13 -->
