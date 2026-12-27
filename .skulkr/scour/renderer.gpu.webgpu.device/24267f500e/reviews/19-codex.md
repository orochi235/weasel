## Cancelling a shader replacement leaves its registration waiting for obsolete GPU work
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:253 (settled)
- scenario: Start a replacement with registerProgramAsync after drawing its predecessor, let it reach pipeline validation, and dispose the renderer or supersede the replacement before the GPU answers. CustomPrograms.discardPending ends the trial and deletes the candidate, but settled is already suspended in Promise.all and observes neither change until all the obsolete pipeline answers arrive. Its contract promises that this wait ends when the trial is ended or the program is deleted.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: trial lifetime changes do not wake awaiting callers
- confidence: sure

## A whole-module shader is squeezed into the visible part of a clipped viewport
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:225 (applyViewport)
- scenario: Use the renderer's setTarget with a 100-pixel-wide viewport starting at x = -50 and a registered whole WGSL module whose vertex entry point returns ordinary clip coordinates, as the README permits. A feature at clip x = 0 should map to x = 0 on the canvas. The device applies a viewport spanning 0 to 50, and the module has no kit viewport-fold binding, so the feature instead maps to x = 25. Panning a target edge off the canvas stretches its shader output into the remaining area.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts
- size: design
- cause: viewport emulation requires a vertex transform that whole modules never receive
- confidence: sure

## Drawing after a same-size resize in an open pass writes into discarded canvas textures
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:81 (canvasResized)
- scenario: Extend the same-size resize during a pass covered in WebGPUDevice.test.ts by issuing another valid draw immediately after canvasResized instead of reading back. CanvasTarget.dispose nulls its backing textures, but the open encoder still targets the retired views. With a settled pipeline and no intervening flush, draw returns true and endPass submits, yet CanvasTarget.finish has no frame texture to present. The resize should discard pre-resize pixels and subsequent draws should reach the fresh buffer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts
- size: function
- cause: resize invalidates backing storage without restarting the active canvas pass
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
packages/renderer/src/gpu/webgpu/canvasClaims.ts
packages/renderer/src/gpu/webgpu/deviceLoss.ts
packages/renderer/src/gpu/webgpu/flags.ts
packages/renderer/src/gpu/webgpu/openWebGPU.ts
packages/renderer/src/gpu/webgpu/requestRendererDevice.ts
packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts
packages/renderer/src/gpu/webgpu/wgpuFrame.ts
packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
packages/renderer/src/gpu/webgpu/wgpuProgram.ts

<!-- done: 3 findings, files read: 10 -->
