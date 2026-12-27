## A zero-byte interior copy makes known indices unreadable
- where: packages/renderer/src/testing/bufferContents.ts:116 (copy)
- scenario: Upload Uint16 indices [0, 1, 2], then copy zero bytes into byte offset 2 of that buffer through COPY_WRITE_BUFFER from a separate staging buffer. The known span [0, 6) splits at 2 even though no bytes changed. A subsequent drawElements reading all three indices falls back to unknown vertex reads and can consume a staged upload for a different triangle. The existing zero-byte-copy test in bufferContents.test.ts copies at offset 0 and never splits the span.
- evidence: read
- severity: medium
- size: line
- cause: empty interval subtraction splits a known range
- confidence: sure

## A deleted framebuffer can become bound again
- where: packages/renderer/src/testing/glRecorder.ts:220 (createGLRecorder apply)
- scenario: Bind a framebuffer, delete it, bind a fresh framebuffer, and then try to bind the deleted one. The recorder replaces the fresh binding with the deleted framebuffer, which getParameter(DRAW_FRAMEBUFFER_BINDING) then returns. WebGL rejects the deleted handle and keeps the fresh binding.
- evidence: read
- severity: low
- size: line
- cause: framebuffer deletion clears bindings without invalidating the handle
- confidence: sure

## A draw through a copy can settle the stride of an unrelated overwritten upload
- where: packages/renderer/src/testing/pendingUploads.ts:106 (hold)
- scenario: Upload X to vertex buffer A before defining any pointers, copy X into staging buffer B, then upload Y to A and overwrite Y too. Both spent entries in A have the same unsettled stride, so Y delegates to X. Before defining A's pointers, use B as a vertex buffer and draw X with a vec3 pointer. Listing uploads now reports Y at stride 3 even though its bytes never entered B. This differs from the ruled case because the stride came from drawing the representative through another buffer, not from a layout settling the spent uploads in A.
- evidence: read
- severity: medium
- size: design
- cause: stride deduplication assumes an empty local entry has no live copies
- confidence: sure

## Releasing the harness after a device loss leaves that device's errors behind
- where: packages/renderer/src/testing/parityDevices.ts:137 (destroySharedDevice)
- scenario: Open the shared device, lose it and let its loss callbacks run, then call releaseDevice() as the file's teardown. The callbacks have cleared shared but left a record with the loss message. destroySharedDevice() clears latest and returns without dropping that record, so takeErrors() in a later case or file can still return the released device's loss.
- evidence: read
- severity: medium
- size: function
- cause: teardown looks only at the current shared request
- confidence: sure

## Release leaves records and listeners for externally supplied devices
- where: packages/renderer/src/testing/parityHarness.ts:213 (releaseDevice)
- scenario: Render a frame on a caller-supplied device, as parityHarness.test.ts does via pairOn(fake), then use releaseDevice() as the sole file teardown. The foreign device survives as intended, but the record and its uncaptured-error listener stay registered, and subsequent errors on it still appear in takeErrors(). Repeating this with fresh devices retains each one in the module's records map.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityDevices.ts
- size: function
- cause: file teardown omits device-record cleanup
- confidence: sure

## The recorder aliases valid buffer targets to zero
- where: packages/renderer/src/testing/glConstants.ts:47 (GL_CONSTANTS)
- scenario: In a recorder test stage data with gl.bindBuffer(gl.UNIFORM_BUFFER, a) and gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, b), then write through gl.UNIFORM_BUFFER. Both constants are absent and resolve to 0, so the write goes to b. vertexUploads.test.ts already supplies the literal UNIFORM_BUFFER enum to avoid the fallback in its uniform-buffer case.
- evidence: read
- severity: low
- size: line
- cause: missing buffer-target enums
- confidence: sure

## Reporting an earlier comparison can steal a later frame's GPU error
- where: packages/renderer/src/testing/parityHarness.ts:356 (errorsBehind)
- scenario: Save the result of renderBoth, then start a second frame on the same device. Have that frame raise an uncaptured error while its readback is pending. Call report on the first result before the second readback finishes. report drains the shared record, fails the first comparison with the second frame's error, and leaves the second frame able to pass.
- evidence: read
- severity: medium
- size: design
- cause: report drains the active frame's device error queue outside frame serialization
- confidence: sure

## The coverage helper emits part of a shared edge as an outline
- where: packages/renderer/src/testing/coverageEdges.ts:84 (coverageEdges)
- scenario: Use adjacent triangles [0, 0, 100, 0, 0, 10] and [0, 0, 100, 0, 0, -0.01], as can occur where a tessellation leaves a long sliver. Both cover positive area and share the entire horizontal side. Near x=80 the lower triangle is only 0.002 px thick, so the offset probe jumps past it and the helper returns that stretch of the shared side as a coverage edge. The trim comparison uses those segments to excuse pixel differences.
- evidence: read
- severity: low
- size: design
- cause: a single fixed-distance probe can step over an adjacent polygon
- confidence: sure

## Fake GPU error events identify an internal EventTarget as their device
- where: packages/renderer/src/testing/fakeGpuDevice.ts:233 (fakeErrors raise)
- scenario: Give two fake devices the same uncapturederror listener and use event.currentTarget to attribute a validation error, for example after an unaligned queue write. The callback gets the internal EventTarget instead of the GPUDevice and cannot look up the device in a GPUDevice-keyed map. The onuncapturederror path even sets this to the GPUDevice while event.currentTarget still identifies the internal object.
- evidence: read
- severity: low
- size: design
- cause: events dispatch on a separate object from the fake device
- confidence: sure

## Two fake devices open different WebGPU contexts on the same canvas
- where: packages/renderer/src/testing/fakeGpuDevice.ts:245 (fakeContexts)
- scenario: Use contextOf(canvas) on a second fake device when testing renderer replacement after device loss. The returned context is a new object with separate configuration even though getContext('webgpu') on the same real canvas returns the original context. A pair of renderers using those fake contexts can bypass the real renderer's same-context ownership check.
- evidence: read
- severity: low
- size: design
- cause: canvas context identity is scoped to a device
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

<!-- done: 10 findings, files read: 13 -->
