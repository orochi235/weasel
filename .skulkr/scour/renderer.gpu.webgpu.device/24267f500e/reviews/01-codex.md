# renderer.gpu.webgpu_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass focused on adapter and device lifecycle, render-pass ownership, and pipeline and program setup.

## Findings

- **A failed WebGPU operation can leave cleanup holding an ended render pass** (existing ledger finding, still present). `packages/renderer/src/gpu/webgpu/wgpuFrame.ts:110` closes the current pass before calling the operation. If the operation throws, the restart is skipped and the current-pass field still refers to the ended encoder. Later cleanup can attempt to end it again and invalidate work already encoded in the frame.

No new distinct finding confirmed in this pass.
