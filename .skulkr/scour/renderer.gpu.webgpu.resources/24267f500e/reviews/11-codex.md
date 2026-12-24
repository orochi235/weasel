## An oversized registered texture is cached as a failed GPU resource
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:149 (gpuTexture)
- scenario: Register a fully loaded 9000×1000 panorama with registerTexture and sample it in a custom shader on a device whose maxTextureDimension2D is 8192. draw/uploadTexture.ts sends an ordinary registered texture directly to GLTextureCache.uploadRegistered, which calls createTexture at the source dimensions. WebGPU returns an invalid texture and reports a validation error asynchronously. createFilledTexture's catch does not run, so the cache remembers the invalid texture as uploaded. Binding it can invalidate the submission that also draws unrelated content, and the cache reuses it on later frames. Reject the dimensions before publishing the resource, or supply a valid texture through a supported resize path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLTextureCache.ts, packages/renderer/src/draw/uploadTexture.ts
- size: function
- cause: allocation validation errors bypass synchronous upload failure handling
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
