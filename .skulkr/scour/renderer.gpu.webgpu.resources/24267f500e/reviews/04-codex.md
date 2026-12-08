## Generating mipmaps for a target makes its next render pass invalid
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:75 (createTarget)
- scenario: Render to a 4×4 offscreen target, generate mipmaps for its color texture, then begin another pass on the same target. Its color attachment now uses the all-level sampling view, which WebGPU rejects as a render attachment. The pass needs a level-0 view of the current GPU texture. The ids attachment has the same issue.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: design
- cause: shared sampling and attachment view
- confidence: sure

## Resolving into a mipmapped texture leaves the previous image in its mip levels
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:196 (encodeResolve)
- scenario: Resolve a red multisampled target into a single-sample target, generate its color mipmaps and enable mip filtering, then resolve a solid blue image over it. A minified draw can still sample red from the old mip levels. After the second resolve it should sample level 0 until the mipmaps are rebuilt.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: resolve bypasses mip invalidation
- confidence: sure

## Replacing an attached texture during a pass discards later draws to it
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:220 (writeTexture)
- scenario: Begin an offscreen pass, clear its color texture with a same-size null write, then draw before ending the pass. The pass still holds the original attachment view, so the draw lands in the retired texture and the target's current texture stays empty. The draw should land in the replacement after the write.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts
- size: design
- cause: replacement leaves the open attachment bound
- confidence: sure

## Odd-sized mipmaps omit source texels during downsampling
- where: packages/renderer/src/gpu/webgpu/wgpuUtility.ts:29 (MIP_WGSL fragment)
- scenario: Generate mips for a 3×1 texture with opaque white outer texels and an opaque black center. The 1×1 mip samples the center exactly and becomes black. An area average should include the outer texels and yield two-thirds white. This affects ordinary non-power-of-two images.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bilinear point sample used as a box filter
- confidence: sure

## Viewport clipping shifts custom vertices whose clip-space w differs from one
- where: packages/renderer/src/gpu/webgpu/wgsl/common.ts:23 (weasel_clip)
- scenario: A custom vertex returns perspective clip coordinates with w=2 and the viewport extends beyond the left edge of the target. The viewport-fold offset is applied before the GPU divides by w, so the vertex receives half the intended screen-space offset. The offset must be multiplied by w before the perspective divide.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clip-space translation omits homogeneous w
- confidence: sure

## Kit shader assembly puts user WGSL directives after declarations
- where: packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:85 (assembleCustomWgsl)
- scenario: A custom fragment starts with a module directive such as `diagnostic(off, derivative_uniformity);` before its fragment function. The kit inserts its own struct and function declarations first, so the GPU rejects the assembled module. Effects assembled by `assembleEffectWgsl` fail the same way. Module directives need to precede the generated declarations.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/effectPrelude.ts
- size: design
- cause: prelude concatenation ignores directive placement
- confidence: sure

## Stencil clears cache separate pipelines for masks that affect the same bits
- where: packages/renderer/src/gpu/webgpu/wgpuUtility.ts:56 (UtilityDraws.clear)
- scenario: A caller passes successive 32-bit masks with the same low byte, for example 0x01, 0x101 and 0x201. Only the low eight bits affect the target's stencil, yet each value creates another retained render pipeline. Repeated clears with wider computed masks can grow the cache far beyond the 256 effective masks.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cache key uses unmasked stencil bits
- confidence: sure

## Whole WGSL modules are misclassified when the vertex stage has a following attribute
- where: packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:73 (declaresEntryPoints)
- scenario: Register a complete WGSL module whose valid vertex declaration begins `@vertex @diagnostic(off, derivative_uniformity) fn vs(...)`. The regex looks for `fn` immediately after `@vertex`, so the kit wraps the module as helper functions and emits calls to a nonexistent custom fragment helper. The module should be recognized and compiled as supplied. Entry-point reflection uses the same adjacency assumption.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: function
- cause: entry-point matching assumes attribute order
- confidence: sure

## Resizing a target texture leaves the rest of the framebuffer at its old dimensions
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:75 (createTarget)
- scenario: Create a 64×64 target with stencil, use `writeTexture` to replace its color pixels with a 32×32 image, and begin a pass using the target's reported dimensions. The color view now points at 32×32 storage while the depth/stencil attachment, target bounds and viewport still use 64×64. WebGPU rejects the mismatched attachments. Target dimensions and attachments need to stay consistent, or the incompatible replacement needs to be rejected before changing the texture.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: design
- cause: attachment replacement lacks target size constraints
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

<!-- done: 9 findings, files read: 10 -->
