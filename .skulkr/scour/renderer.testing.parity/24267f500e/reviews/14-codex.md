## The GL recorder reports textures as valid before their first bind
- where: packages/renderer/src/testing/glRecorder.ts:288 (createGLRecorder)
- scenario: A texture-liveness test calls createTexture and checks isTexture before the first bind. The recorder returns true as soon as it mints the handle. WebGL only returns true after the texture has been bound to a target, so the stand-in can let a missing first bind pass.
- evidence: read
- severity: low
- fix:
- size: function
- cause: allocation is treated as first bind
- confidence: sure

## The GL recorder cannot report the current program
- where: packages/renderer/src/testing/glRecorder.ts:335 (createGLRecorder)
- scenario: The program-switching check in shaderUniforms.browser.test.ts reads CURRENT_PROGRAM before and after a draw. Running that check against the recorder always gives undefined for both reads, even when the recorded useProgram calls select distinct programs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: getParameter only consults framebuffer state
- confidence: sure

## Fake GPU buffers return the entire allocation for a mapped subrange
- where: packages/renderer/src/testing/fakeGpuDevice.ts:74 (buffer)
- scenario: A test using the ranged readback pattern in gpu/webgpu/mipmaps.browser.test.ts can map an eight-byte staging buffer and request getMappedRange(0, 4) for one RGBA pixel. The fake returns eight bytes where the real method returns four. A nonzero offset likewise still exposes the first byte of the allocation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mapped range arguments are ignored
- confidence: sure

## Parity cleanup unconfigures a successfully built WebGPU canvas twice
- where: packages/renderer/src/testing/parityHarness.ts:152 (disposeBackend)
- scenario: Calling closeBackends after a normal open, or after the build scope rejects with both renderers constructed, calls gpu.dispose(). WebGPU target release already unconfigures the context. The harness then obtains the context and unconfigures it again, so teardown issues two calls for one configured surface.
- evidence: read
- severity: low
- fix:
- size: line
- cause: harness repeats renderer-owned context teardown
- confidence: sure

## An unreported GPU error can fail the next parity case
- where: packages/renderer/src/testing/parityHarness.ts:191 (closeBackends)
- scenario: A case such as the run-breaking paint comparison in parity.browser.test.ts uses renderEach and direct pixel assertions. If rendering generates a scoped validation error and an assertion fails, closing the backend leaves the error queued. The next report call on a clean frame consumes it and fails that case as well. Errors ought to be attributed to the case or backend that produced them.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: validation diagnostics have module lifetime and report drains them
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 5 findings, files read: 5 -->
