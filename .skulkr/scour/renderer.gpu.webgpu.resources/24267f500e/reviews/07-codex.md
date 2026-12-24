## Restoring a canvas to its previous size resurrects its old frame
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:178 (CanvasTarget.frameTexture)
- scenario: Draw into a 640×480 canvas, resize it to 800×600, then resize it back before another pass. Readback returns the pre-resize frame because the private texture still matches, even though resizing reset the drawing buffer. The next load pass also reuses the stale color and stencil through ensure().
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, canvas backing-store resize integration
- size: design
- cause: dimensions used as resize history
- confidence: sure

## Resolving into a multisampled destination dereferences a null texture
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:243 (encodeResolve)
- scenario: Create two 4× targets with createTarget, draw into the first, then pass both to resolve with a nonempty rectangle. The API accepts both as GpuTarget, but the destination has no color texture and the operation throws from dropMips after encoding the first half of the resolve. The contract needs to require a single-sampled destination or support the supplied destination.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: destination sample constraint absent from the API
- confidence: sure

## Zero-area targets report no bytes for allocated attachments
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:100 (createTarget)
- scenario: Create the 0×10 multisampled stencil target exercised by WebGPUDevice.test.ts. Both attachments allocate 1×10 storage, and resolve can allocate a 1×10 intermediate, yet bytes reports zero. The getter should account for the physical dimensions of those allocations.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: line
- cause: accounting uses logical dimensions
- confidence: sure

## A semicolon inside a WGSL directive comment breaks shader assembly
- where: packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:105 (assembleCustomWgsl), packages/renderer/src/gpu/webgpu/wgsl/effectPrelude.ts:39 (assembleEffectWgsl)
- scenario: Start a registered shader's WGSL with `diagnostic(off, /* compatibility; see shader notes */ derivative_uniformity);` followed by the required fragment or effect function. The directive is legal WGSL, but liftDirectives cuts it at the semicolon in the comment. The generated prelude is inserted inside that comment and the rest of the directive appears after the prelude, so the shader fails to compile.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: function
- cause: directive terminator matched inside comments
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
