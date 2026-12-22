## Returning a canvas to its previous dimensions can bring back pre-resize pixels
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:178 (CanvasTarget.frameTexture)
- scenario: Draw a frame at 800×600, resize to 1000×600, then restore 800×600 before the next pass, as can happen when a layout is resized and restored between frames. A readCanvas call at 1000×600 returns transparent pixels, but a readCanvas call after restoring 800×600 returns the old frame. The next pass also reuses the old color and stencil buffers via ensure. Resizing should discard the old contents.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/targetRect.ts
- size: design
- cause: canvas size used as a substitute for resize invalidation
- confidence: sure

## A target with zero logical area reports zero attachment bytes
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:100 (createTarget)
- scenario: Use the supported 0×10 multisampled stencil target from the no-area target test. The backing textures are each 1×10 with four samples, but target.bytes reports zero even after a resolve allocates an additional 1×10 texture. Byte accounting should use the allocated extent for each attachment.
- evidence: read
- severity: low
- size: function
- cause: byte accounting uses logical dimensions instead of allocation dimensions
- confidence: sure

## Resolve throws after starting GPU work when its destination is multisampled
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:242 (encodeResolve)
- scenario: Configure a scratch target and a destination with samples: 4 and call the documented resolve operation with a nonempty rectangle. The API accepts either target as dest. The implementation allocates and encodes the source resolve, then dropMips dereferences the destination's null color. The API should reject unsupported destinations at its boundary or implement that destination variant.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: design
- cause: resolve destination type admits textures with no copyable color attachment
- confidence: sure

## A valid spaced WGSL stage attribute sends a complete custom module through the snippet wrapper
- where: packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:92 (declaresEntryPoints)
- scenario: Register a complete module through the documented wgsl.frag form, with `@ vertex fn vs` and its own fragment entry point. The WGSL attribute grammar allows whitespace between the @ token and the name. The detector requires them to be adjacent, so assembly appends entry points which call snippet functions the program never supplied. The complete module should be passed through and its stage declarations reflected.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts, packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: function
- cause: stage detection treats two WGSL tokens as one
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
