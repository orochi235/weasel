## The recorder recognizes textures before their first bind
- where: packages/renderer/src/testing/glRecorder.ts:287 (createGLRecorder)
- scenario: A test creates a texture and uses the typed WebGL isTexture query before binding it. The recorder returns true immediately, while WebGL only recognizes it as a texture after its first bind. This can make a test pass even if the initialization path omitted the bind.
- evidence: read
- severity: low
- fix:
- size: function
- cause: texture recognition begins at handle creation
- confidence: sure

## The fake reports success for a readback mapping interrupted by teardown
- where: packages/renderer/src/testing/fakeGpuDevice.ts:69 (fakeGpuDevice)
- scenario: Start a readback with renderEach, then destroy the device or the staging buffer before awaiting the readback. The fake already resolved mapAsync, so the continuation reads bytes and succeeds. A real outstanding mapping can be aborted by teardown and must reject.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mapping has no pending state
- confidence: sure

## Reusing a closed backend pair reconfigures its disposed GPU canvas
- where: packages/renderer/src/testing/parityHarness.ts:284 (renderFrame)
- scenario: Keep the Backends result, call closeBackends, then call renderEach with that result. Both renderer render calls ignore disposal, but the harness configures the WebGPU canvas again before checking the drawing buffer sizes. The pair has already been removed from opened, so another closeBackends cannot undo the configuration. A closed pair should reject before touching either context.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame rendering bypasses backend lifetime tracking
- confidence: sure

## A failed frame can charge its validation error to the next comparison
- where: packages/renderer/src/testing/parityHarness.ts:123 (scoped)
- scenario: renderBoth rejects after a validation failure also causes the staging buffer map to fail. scoped saves the validation message in the shared queue before propagating the mapping rejection. The caller's normal report call is skipped, so the next successful comparison can fail in report with the earlier frame's message. The failed operation should carry its own validation error.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: validation diagnostics are queued separately from operation results
- confidence: sure

## Software WebGL can pass the hardware parity gate when its renderer name is masked
- where: packages/renderer/src/testing/parityHarness.ts:108 (requireGpu)
- scenario: Run parity with hardware WebGPU and SwiftShader WebGL in a browser that withholds WEBGL_debug_renderer_info. A generic gl.RENDERER string contains no SwiftShader marker, so both backend names pass the gate even though the WebGL edges are rasterized by software.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a masked renderer name is accepted as hardware evidence
- confidence: likely

## Uploading from a DataView records mutable bytes
- where: packages/renderer/src/testing/glRecorder.ts:206 (snapshot)
- scenario: A test uses the typed gl.bufferSubData API to upload from a DataView over a reusable interleaved buffer, then updates a field through that view before the next upload. Both recorded calls expose the second upload's bytes. The first call should preserve the bytes that were supplied at that call.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DataView arguments are excluded from snapshots
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 6 findings, files read: 5 -->
