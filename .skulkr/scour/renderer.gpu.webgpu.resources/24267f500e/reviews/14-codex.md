## Oversized multisampled targets bypass the texture size check
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:88 (createTarget)
- scenario: On a device with an 8192-pixel texture limit, allocate a 9000×1000 offscreen target for a wide export. A single-sampled target throws a RangeError at creation, while requesting four samples takes the raw createTexture path and returns a target backed by invalid multisample and stencil textures. Drawing or resolving it then yields WebGPU validation errors instead of rejecting the allocation at the same boundary.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: dimension validation only on sampled color texture allocation
- confidence: sure

## The README's whole-module rule fails for registered WGSL effects
- where: packages/renderer/src/gpu/webgpu/wgsl/effectPrelude.ts:38 (assembleEffectWgsl)
- scenario: Following the WGSL Programs section of packages/renderer/README.md, pass registerEffect a self-contained WGSL module with a vertex entry point for the quad and a fragment entry point that returns a constant color. The README says a module with a vertex entry point is compiled as supplied. The effect assembler always adds its own entry points, including a fragment entry that calls a nonexistent effect function, so the module fails shader compilation.
- evidence: read
- severity: low
- fix: packages/renderer/README.md
- size: line
- cause: whole-module documentation omits the effect-specific source contract
- confidence: sure

## Resizing after a canvas pass split can invalidate unrelated GPU commands
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:206 (CanvasTarget.finish)
- scenario: Begin a canvas pass, resolve an offscreen target while it is open, then change the canvas backing dimensions and call canvasResized before endPass. The resolve splits the canvas pass and queues a presentation copy into the current canvas texture on the same unsubmitted encoder as the offscreen resolve. Changing the backing dimensions expires that presentation texture. EndPass then submits commands referencing a destroyed texture, losing the offscreen resolve as well as the pre-resize canvas contents.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: presentation copy targets a transient texture before the encoder is ready to submit
- confidence: likely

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
