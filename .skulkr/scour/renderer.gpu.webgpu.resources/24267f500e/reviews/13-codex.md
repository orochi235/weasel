## External image uploads into r8 textures fail WebGPU validation
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:196 (upload)
- scenario: Pass a canvas or ImageData to createTexture('r8', sampling, { source, premultiply: false }). The declared API allows this and WebGLDevice.test.ts exercises the combination. WebGPU sends the r8unorm destination to copyExternalImageToTexture, whose supported destination formats exclude r8unorm. The copy fails validation and the returned texture has no uploaded red channel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: external image copy ignores destination format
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

<!-- done: 1 findings, files read: 10 -->
