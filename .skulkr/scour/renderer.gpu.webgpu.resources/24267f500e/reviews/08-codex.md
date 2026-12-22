## Canvas readback can resurrect pixels after a resize
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:178 (CanvasTarget.frameTexture)
- scenario: Draw a colored frame on a 300×200 canvas, resize it to 600×400 and then back to 300×200 before drawing again, and call readCanvas. The retained texture still matches the final dimensions and returns the old frame. Assigning the canvas dimensions cleared its drawing buffer, so readback should return transparent pixels. The next load pass can also reuse the stale color and stencil through ensure.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: size equality doubles as resize history
- confidence: sure

## Resolving into a multisampled destination dereferences a missing color texture
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:242 (encodeResolve)
- scenario: Create two 64×64 targets with samples set to 4, draw to the first, then call resolve with the second as the destination and a full-size rectangle. Both targets meet the declared GpuTarget parameter type, but the destination has color set to null, so dropMips throws after encoding the source's resolve. The operation should require a single-sampled destination before encoding anything.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: destination sample requirement absent from the resolve contract
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/wgpuResources.ts
packages/renderer/src/gpu/webgpu/wgpuTargets.ts
packages/renderer/src/gpu/webgpu/wgpuUtility.ts
packages/renderer/src/gpu/webgpu/wgsl/batchFill.ts
packages/renderer/src/gpu/webgpu/wgsl/common.ts
packages/renderer/src/gpu/webgpu/wgsl/composite.ts
packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts
packages/renderer/src/gpu/webgpu/wgsl/effectPrelude.ts
packages/renderer/src/gpu/webgpu/wgsl/effects.ts
packages/renderer/src/gpu/webgpu/wgsl/glyphCell.ts

<!-- done: 2 findings, files read: 10 -->
