## Fake render-pass calls can report offsets written after encoding
- where: packages/renderer/src/testing/fakeGpuDevice.ts:93 (renderPass)
- scenario: A test drives two setBindGroup calls with the same dynamic-offset array, updating its first offset between draws to select the next uniform block. Both logged calls show the second offset, although the first command consumed the first offset when encoded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutable argument references retained in the call log
- confidence: sure

## Fake textures omit the sample count and mip count from their handles
- where: packages/renderer/src/testing/fakeGpuDevice.ts:79 (texture)
- scenario: A test creates a four-sample attachment or a texture with a mip chain and inspects the GPUTexture passed to a consumer. Its sampleCount and mipLevelCount are undefined instead of the descriptor values. Even the one-sample, one-level defaults are missing. The renderer creates both multisampled attachments and mipmapped textures.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete descriptor projection
- confidence: sure

## A newly allocated WebGL texture reports live before its first bind
- where: packages/renderer/src/testing/glRecorder.ts:288 (createGLRecorder)
- scenario: A test allocates a texture and checks isTexture before binding it to a target. The recorder answers true immediately, whereas WebGL answers false through the first bind. This hides differences in sequences that use isTexture to decide whether a handle is usable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: allocation treated as first binding
- confidence: sure

## Recorded GL upload arguments can change after the upload
- where: packages/renderer/src/testing/glRecorder.ts:206 (snapshot)
- scenario: The renderer's buffer-writing path accepts an ArrayBufferView and forwards it to bufferSubData. A test that uses a DataView over reusable staging bytes and rewrites them for its next upload sees the later bytes in the first recorded call. The first call should retain the bytes present at upload time.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DataView excluded from upload snapshots
- confidence: sure

## A throwing paint disposer strands the other parity backend
- where: packages/renderer/src/testing/parityHarness.ts:147 (disposeBackend), packages/renderer/src/testing/parityHarness.ts:191 (closeBackends)
- scenario: A parity case uses a registered paint whose resource-release hook throws. ContextResources frees its own parts and rethrows through the WebGL renderer's dispose. The pair has already been removed from opened, so the GPU renderer and WebGL context escape teardown, and the loop stops before disposing later pairs. A second close cannot recover the removed pair. Teardown should attempt every disposal before surfacing the error.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fail-fast disposal after removing the tracked pair
- confidence: sure

## A scoped validation failure can disappear from the parity report
- where: packages/renderer/src/testing/parityHarness.ts:92 (takeErrors)
- scenario: A parity case calls scoped with a label containing CopyTextureForBrowser to identify an operation under test. Any validation failure from that scope inherits the label and is silently discarded by takeErrors, so report can pass when the pixels agree. The browser-presentation exception should apply only to the known browser diagnostic.
- evidence: read
- severity: low
- fix:
- size: function
- cause: substring suppression applied to all diagnostics
- confidence: sure

## The GPU gate accepts software rasterizers other than SwiftShader
- where: packages/renderer/src/testing/parityHarness.ts:108 (requireGpu)
- scenario: On a Linux browser using Mesa's llvmpipe for WebGL and a hardware WebGPU adapter, neither name contains SwiftShader. The parity test proceeds with a CPU rasterizer on one side, although requireGpu promises to skip unless both backends have a GPU.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one software rasterizer name used as the hardware test
- confidence: likely

## Files read
packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts
<!-- done: 7 findings, files read: 5 -->
