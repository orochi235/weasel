## Oversized multisampled targets bypass the size check
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:88 (createTarget)
- scenario: On a device whose maximum side is 8192, request a 9000×256 render target with four samples. The single-sampled path throws RangeError through gpuTexture. The multisampled path calls device.createTexture directly and returns a target with an invalid attachment, so validation instead fails asynchronously and drawing cannot use the returned target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dimension check only runs on single-sampled allocation
- confidence: sure

## Oversized canvas backing dimensions produce invalid intermediate attachments
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:174 (CanvasTarget.ensure)
- scenario: Give the renderer a 5000-CSS-pixel-wide canvas with a 2× backing scale and a device whose maximum texture side is 8192. The first canvas pass tries allocating 10000-pixel-wide color and stencil textures and caches their invalid views. WebGPU reports validation errors and the frame draws nothing. The size needs to be handled before entering the pass or rejected with an actionable renderer error.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas allocations use backing dimensions without checking the device limit
- confidence: sure

## Compositing an isolated group drops alpha bias inside transparent painted areas
- where: packages/renderer/src/gpu/webgpu/wgsl/composite.ts:31 (fs)
- scenario: Draw an image with transparent pixels inside its quad under a group color matrix that adds a positive alpha bias. The ordinary draw maps those texels and makes them visible. Set isolate on the same group and COMPOSITE_WGSL forces their mapped alpha to zero, so toggling isolation changes the pixels. The repository documents that the two paths should tint the same painted area.
- evidence: read
- severity: medium
- fix: packages/renderer/src/effects/effectPrelude.ts, packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: design
- cause: color-only intermediate cannot distinguish transparent paint from untouched pixels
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

<!-- done: 3 findings, files read: 10 -->
