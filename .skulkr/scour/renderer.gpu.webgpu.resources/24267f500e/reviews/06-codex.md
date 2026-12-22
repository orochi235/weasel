## Resolving into a multisampled destination throws after encoding a render pass
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:242 (encodeResolve)
- scenario: Create two 4× offscreen targets and call the typed resolve API with the second as destination and a nonempty in-bounds rectangle. The source resolve pass is encoded, then dropMips dereferences the destination's null color. The API should reject the unsupported destination before recording commands or express the single-sampled destination requirement in its types.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: destination sample count is unconstrained
- confidence: sure

## Canvas pixels from before a resize can reappear
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:178 (CanvasTarget.frameTexture)
- scenario: Draw on a canvas, resize it while the renderer is idle, read the canvas, then restore its original dimensions before the next draw. The first read returns zeros but leaves the old attachments alive. The second read returns the pre-resize frame because its dimensions match again. A resize should clear the preserved frame.
- evidence: read
- severity: low
- size: function
- cause: size mismatch leaves the previous frame eligible for reuse
- confidence: sure

## Empty targets can report zero bytes for allocated attachments
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:100 (createTarget)
- scenario: Create the 0×10 multisampled stencil target exercised by WebGPUDevice.test.ts. Both native textures are 1×10 and use four samples per pixel, but target.bytes reports zero. Single-sampled color and ID textures have the same accounting discrepancy at level zero.
- evidence: read
- severity: low
- size: function
- cause: memory accounting uses logical dimensions
- confidence: sure

## A fully clipped resolve allocates a full-size intermediate texture
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:226 (encodeResolve)
- scenario: Resolve a 4× multisampled 2048×2048 source into a single-sampled target with x at the destination's right edge. The copy rectangle is empty, but the source gains a 16 MiB resolved texture that stays allocated until target deletion, and the encoder records an MSAA resolve. Clipping can establish that there is no work before either operation.
- evidence: read
- severity: low
- size: function
- cause: multisample resolve precedes rectangle clipping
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

<!-- done: 4 findings, files read: 10 -->
