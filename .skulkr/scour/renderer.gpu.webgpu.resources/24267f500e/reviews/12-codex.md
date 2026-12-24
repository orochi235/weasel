## Oversized texture replacements discard the previous texture and install an invalid GPU handle
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:246 (writeTexture)
- scenario: Replace a registered texture with a canvas or decoded image wider than the device's maxTextureDimension2D, for example a 9000×1000 panorama on a device limited to 8192. The registered texture path in GLTextureCache.ensure forwards the source at full size. WebGPU reports allocation failure as a validation error and returns an invalid handle, so the try/catch around upload does not stop the swap. The wrapper retires the old texture and the cache remembers the replacement as uploaded. Subsequent draws can bind the invalid handle and invalidate a submission. An unsupported replacement should fail before changing the existing texture.
- evidence: read
- severity: medium
- size: line
- cause: texture dimensions unchecked before allocation and swap
- confidence: sure

## A resolve from a single-sampled target into itself can invalidate the submission
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:256 (encodeResolve)
- scenario: Scroll the contents of a single-sampled offscreen surface by resolving its lower rectangle into the same surface at a positive y offset. Both arguments typecheck, and the WebGLDevice tests explicitly exercise single-sampled resolve sources. The destination check only checks sample count. The WebGPU path encodes a copy with the same texture and mip as source and destination, which validation rejects. Handle the alias through a temporary texture or reject it before encoding so unrelated commands in the submission can still run.
- evidence: read
- severity: low
- size: function
- cause: aliased source and destination subresources
- confidence: sure

## Whole-module WGSL silently drops a supplied vertex stage
- where: packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:99 (wgslModuleOf)
- scenario: Start with a registered WGSL program whose frag contains a complete module, then supply a vert helper to warp that program's geometry. ProgramSource accepts the combination because both WGSL forms share ShaderSource. Registration treats the changed vert as a new source, but compilation returns frag verbatim and the original geometry still draws. The source representation should distinguish a complete module from the form that takes a vertex override.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/registerProgram.ts, packages/renderer/src/shaders/CustomPrograms.ts, packages/renderer/src/gpu/webgpu/wgsl/paintPrelude.ts
- size: design
- cause: shared source type accepts an inapplicable stage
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
