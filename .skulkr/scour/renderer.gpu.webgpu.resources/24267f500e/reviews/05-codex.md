## A mipmapped render target cannot be reopened for drawing
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:75 (createTarget)
- scenario: Draw into a 64×64 target, generate mipmaps on its public color texture, then begin another pass on the target. The pass uses the full-chain sampling view as a color attachment. WebGPU requires an attachment view to select a single mip level, so the pass fails validation instead of drawing to level 0. The IDs attachment uses the same view selection.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: shared attachment and sampling view
- confidence: sure

## Color writes through a render target leave its mipmaps stale
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:194 (encodeResolve)
- scenario: Generate mipmaps for a target containing blue, then resolve a red multisampled target into it. The copy updates level 0 and keeps the old blue mip levels visible, so a later minified draw can show blue. Sampling should fall back to level 0 until the chain is regenerated. Draws through a dedicated level-0 attachment view would need the same invalidation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts, packages/renderer/src/gpu/webgpu/wgpuFrame.ts
- size: function
- cause: attachment writes bypass mip invalidation
- confidence: sure

## Odd-sized textures lose texels in the mipmap downsample
- where: packages/renderer/src/gpu/webgpu/wgpuUtility.ts:29 (MIP_WGSL)
- scenario: Generate the 1×1 level of a 3×1 texture with opaque white edge texels and an opaque black center. The linear tap at u=0.5 reads just the black center instead of averaging all three texels as the documented box filter would. Common odd image dimensions can lose thin features when minified.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single bilinear tap for an odd-sized footprint
- confidence: sure

## Straight-alpha bitmap uploads can store premultiplied texels
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:177 (upload)
- scenario: Upload the default-option ImageBitmap used for a font atlas with premultiply false. The external copy path still stores premultiplied values for this bitmap, reducing the RGB field values wherever alpha is partial. The renderer's straight-texel contract requires those values to retain their original scale. docs/TODO.md records this behavior and the cross-backend ruling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bitmap alpha handling relies on destination flag alone
- confidence: sure

## A throwing upload can discard the texture it was meant to replace
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:220 (writeTexture)
- scenario: Replace a valid 64×64 texture with a decoded cross-origin image of a different size whose pixels are blocked. The code installs a fresh texture and schedules retirement of the original before the external-image copy throws. Catching that error leaves the texture handle pointing at the blank replacement instead of preserving the previous pixels and dimensions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement committed before upload succeeds
- confidence: sure

## Clipped viewports misplace custom vertices with non-unit clip W
- where: packages/renderer/src/gpu/webgpu/wgsl/common.ts:23 (weasel_clip)
- scenario: Supply a custom WGSL vertex function returning homogeneous clip positions with w=2 and draw with a viewport partly outside the target. The wrapper applies the NDC offset directly to clip XY, so the perspective divide halves the offset. The offset must be multiplied by W before adding it to clip XY to keep the visible portion aligned with an unclipped draw.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: NDC translation applied in homogeneous coordinates
- confidence: sure

## An attribute after @vertex makes a complete module look like a fragment snippet
- where: packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:73 (declaresEntryPoints)
- scenario: Register a complete WGSL module with a vertex declaration starting `@vertex @must_use fn vs`. WGSL accepts a list of function attributes, but this check demands fn immediately after @vertex, so assembly injects wrappers that expect a fragment helper the module never declared. Entry-point reflection has the same adjacency assumption.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: function
- cause: entry detection assumes one function attribute
- confidence: sure

## Target memory accounting omits allocated mip levels
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:74 (createTarget)
- scenario: Generate mipmaps on the color texture of a 256×256 single-sampled target. Its bytes getter still counts only 262144 color bytes, though the allocated chain holds 349524. Dropping the sampling view back to level 0 after a write leaves those allocated levels in memory.
- evidence: read
- severity: low
- fix:
- size: function
- cause: memory accounting counts base level only
- confidence: sure

## Resizing an exposed target texture leaves the target's attachments inconsistent
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:75 (createTarget)
- scenario: Make a 64×64 stencil target, then use writeTexture to replace its public color with a 32×32 image. The next pass attaches the new 32×32 color view alongside the original 64×64 stencil view, which fails WebGPU attachment-size validation. Even without stencil, the target still advertises the old viewport and scissor bounds. The resize should either be rejected before replacing an attached texture or keep the target and all its attachments consistent.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: target has fixed bounds and replaceable attachment storage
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
