## A zero-byte copy makes known index bytes appear unknown
- where: packages/renderer/src/testing/bufferContents.ts:116 (copy)
- scenario: Extend the zero-byte copy case in bufferContents.test.ts by setting the destination offset to 2 in its 6-byte index buffer. The copy splits the known interval into [0, 2) and [2, 6), so the subsequent indexed draw cannot read all three indices as one known range. It falls back to taking both staged triangles instead of only the indexed one. A zero-byte copy should preserve the full known interval.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty interval subtraction splits a known range
- confidence: sure

## Fake GPU buffer mapState is frozen at creation
- where: packages/renderer/src/testing/fakeGpuDevice.ts:81 (fakeGpuDevice)
- scenario: Create a MAP_READ buffer and call mapAsync. Its mapState remains unmapped both while the map is pending and after it resolves. A mappedAtCreation buffer likewise reports mapped after unmap.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Object.assign reads the mapping getter and copies its initial value
- confidence: sure

## Deleting a framebuffer allows it to become current again
- where: packages/renderer/src/testing/glRecorder.ts:220 (apply)
- scenario: Create and bind a framebuffer, delete it, then try to rebind the deleted handle. FRAMEBUFFER_BINDING reports the deleted handle, although the attempted bind should leave the default framebuffer current.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: deletion clears bindings without retiring the handle
- confidence: sure

## Reusing a caller-owned parity device accumulates loss callbacks
- where: packages/renderer/src/testing/parityDevices.ts:45 (listen)
- scenario: Reuse a caller-owned GPUDevice across cases, as supported by renderEach and exercised by the hand-built pairs in parityHarness.test.ts. After each closeBackends, the next case attaches another reaction to the same pending gpu.lost promise. Aborting the old listener leaves that reaction and its captured record alive until the device is lost, so a long-lived device retains one record per case.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: each recreated record subscribes to a non-cancellable loss promise
- confidence: sure

## An invalid active-uniform index returns the last uniform
- where: packages/renderer/src/testing/glRecorder.ts:116 (fixedAnswer)
- scenario: Set activeUniforms to a one-uniform list and call getActiveUniform on its program with index -1, as can happen when inspecting the entry before the first one. WebGL's unsigned index is out of range and should return null. Array.at(-1) instead returns the only uniform and can hide the out-of-range lookup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: relative array indexing wraps negative uniform indices
- confidence: sure

## Releasing an already-lost shared device leaves its error in the harness
- where: packages/renderer/src/testing/parityDevices.ts:140 (destroySharedDevice)
- scenario: Open the shared device, trigger loss, wait for the loss callbacks, and call releaseDevice before taking the errors. The loss callback cleared shared but retained the record because its loss error is unread. destroySharedDevice clears latest and returns early, so a later takeErrors still reports the previous device's loss even though releaseDevice promises to forget it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown only removes the record of a still-shared device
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
