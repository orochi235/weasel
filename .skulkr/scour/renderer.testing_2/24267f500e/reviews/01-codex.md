# renderer.testing_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass checked recorder decoding, vertex upload tracking, shader fixtures, stand-in keys, and stencil and trim assertions.

## Findings

- **Float writes to other buffer targets can be reported as vertex uploads** (existing ledger finding, still present). `packages/renderer/src/testing/vertexUploads.ts:68` accepts float buffer uploads regardless of their target, although its tracked binding comes only from `ARRAY_BUFFER` calls. A non-vertex write can appear under a vertex buffer's stride or produce a misleading missing-stride error. This affects test diagnostics and the geometry those tests compare.

No new distinct finding confirmed in this pass.
