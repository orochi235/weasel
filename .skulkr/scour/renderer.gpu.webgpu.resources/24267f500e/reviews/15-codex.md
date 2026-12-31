## Oversized multisampled targets bypass the WebGPU texture-size check
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:88 (createTarget)
- scenario: On a device with an 8192-pixel texture limit, create a target with width 8193, height 256, and samples 4. The single-sampled path rejects those dimensions through gpuTexture. The multisampled path returns a target backed by an invalid GPU texture and fails through GPU validation when the caller tries to render to it. Both paths should reject the dimensions before allocation.
- evidence: read
- severity: low
- size: line
- cause: size validation is only on the single-sampled allocation path
- confidence: sure

## Large high-DPI canvases create invalid WebGPU attachments
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:174 (CanvasTarget.ensure)
- scenario: A 4200-CSS-pixel-wide canvas at DPR 2 gets an 8400-pixel backing width from sizeCanvas. On a device with an 8192-pixel limit, ensure requests color and stencil textures over that limit and caches their invalid views. Rendering then fails on every frame at that size. The resize or allocation path should handle the device limit explicitly.
- evidence: read
- severity: medium
- fix: packages/renderer/src/targetRect.ts
- size: design
- cause: canvas backing dimensions are used as texture sizes without limit handling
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
