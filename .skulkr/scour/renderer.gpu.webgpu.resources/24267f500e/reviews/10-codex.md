## Decoded image uploads to r8 fail WebGPU validation
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:195 (upload)
- scenario: Pass a decoded ImageData and request an r8 texture, as covered by the WebGLDevice test for uploading the red channel. WebGPU forwards the image to copyExternalImageToTexture with an r8unorm destination, which that operation rejects. The texture should contain the decoded image's red channel.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: external image copy uses a destination format unsupported by that operation
- confidence: sure

## Readback exposes the backing pixel of a zero-sized id attachment
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:268 (encodeReadIds)
- scenario: Create an id target with width 0 and height 8, then read the 1×1 rectangle at (0, 0). The copy reads a physical texel even though the request is wholly outside the logical target. The same leak occurs for a zero-height target when the requested bottom-left y is -1. The entire read should come from the zero-padding path. Besides allocating a staging buffer and mapping it, this can surface a readback error for a region that has no pixels.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: line
- cause: clipping uses the minimum-one physical allocation instead of logical dimensions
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
