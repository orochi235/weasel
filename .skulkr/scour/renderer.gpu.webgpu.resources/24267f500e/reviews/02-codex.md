## Generating mipmaps for a target texture makes its next render pass invalid
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:75 (createTarget)
- scenario: Render into a 4×4 target, call generateMipmaps on its color texture, then render into the same target again. colorView returns the sampling view spanning three mip levels, but a render attachment must select exactly one. The pass should keep drawing into level 0.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: shared attachment and sampling view
- confidence: sure

## A rejected resized image upload replaces the last good texture
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:215 (writeTexture)
- scenario: Replace a populated 32×32 texture with a 64×64 cross-origin HTML image lacking CORS permission. copyExternalImageToTexture throws SecurityError after replaceTexture has already retired the old GPU texture and pointed the handle at the empty replacement. A caller that catches the upload failure should still be able to draw the old image.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: replacement published before upload succeeds
- confidence: sure

## A rejected initial image upload leaves its allocation without explicit cleanup
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:154 (createTexture)
- scenario: Repeatedly attempt to create textures from a tainted canvas. The external image copy throws after the GPU texture has been allocated. Each failed call loses the handle and leaves GPU memory reclamation to garbage collection. The failed creation should destroy the allocation immediately.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: missing allocation cleanup on upload failure
- confidence: sure

## Odd-sized mipmap steps can entirely drop source texels
- where: packages/renderer/src/gpu/webgpu/wgpuUtility.ts:29 (MIP_WGSL)
- scenario: Generate mipmaps for a 3×1 texture with opaque white pixels at both ends and an opaque black center. The single pixel at level 1 samples UV 0.5 and receives only the center, producing black. The documented box filter should include all three pixels and yield two-thirds white.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: one bilinear tap cannot cover an odd-sized footprint
- confidence: sure

## Resolving new color into a mipmapped target leaves its old color visible when minified
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:196 (encodeResolve)
- scenario: Generate mipmaps for an 8×8 blue target color and enable mip sampling. Resolve an 8×8 red multisampled target into it and sample it at one pixel. The copy updates level 0 while the bound sampling view still exposes the old blue levels. Sampling should fall back to the new red level 0 until the mipmaps are regenerated.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: resolve bypasses mip invalidation
- confidence: sure

## A zero-area texture patch disables valid mipmaps
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:232 (writeSubTexture)
- scenario: Generate mipmaps for a checkerboard, then issue a clipped patch with width 0 and an empty byte array. Validation accepts the patch and writeRegion skips the upload, but dropMips has already switched the texture to a level-0-only view. A patch that changes no texels should preserve minified rendering.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: mip invalidation before the empty-write check
- confidence: sure

## Straight-alpha bitmap uploads can corrupt a font atlas
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:177 (upload)
- scenario: Load a font atlas through fetchAtlasFace, which calls createImageBitmap with default options, and upload it using GLTextureCache.upload with premultiply false. The native copy path still premultiplies the bitmap in the case recorded in docs/TODO.md, altering distance values at partially transparent texels. The atlas should retain its straight channels.
- evidence: read
- severity: medium
- fix: packages/font/src/fetchAtlasFace.ts, packages/renderer/src/cache/GLTextureCache.ts
- size: function
- cause: external image copy relies on the destination alpha flag alone
- confidence: likely

## A pass from a second renderer overwrites the first renderer's region on a shared canvas
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:158 (CanvasTarget.finish)
- scenario: Create two WebGPU renderers on the same canvas and device, then have each draw a different tile in the same frame. Each renderer loads its own private backing texture. Finishing the second pass copies its entire backing texture to the swapchain, wiping the first tile even though the second pass never drew over it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/openWebGPU.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: per-renderer canvas backing with whole-surface presentation
- confidence: sure

## Viewport clipping shifts custom vertices with a non-unit perspective divisor
- where: packages/renderer/src/gpu/webgpu/wgsl/common.ts:23 (weasel_clip)
- scenario: Return homogeneous position (0, 0, 0, 2) from a custom vertex function and request a 100-pixel viewport starting at x = -50. The visible viewport is 50 pixels wide and its NDC offset is -1. Applying -1 in clip space moves the vertex to x = 12.5 after division, even though its requested viewport center is x = 0. The offset must be multiplied by the vertex's w.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: NDC translation applied before perspective division without w
- confidence: sure

## A vertex diagnostic attribute prevents a complete WGSL module from registering
- where: packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:73 (declaresEntryPoints)
- scenario: Register a complete WGSL module whose vertex signature begins with @vertex @diagnostic(off, derivative_uniformity) fn vs. The detector misses the legal attribute sequence and wraps the module as prelude functions, adding entry points that call missing functions. Passing the module through also requires the entry-point reflector to accept the same attribute sequence.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: function
- cause: stage detection assumes fn immediately follows the stage attribute
- confidence: sure

## A zero-feather vignette passes equal edges to smoothstep
- where: packages/renderer/src/gpu/webgpu/wgsl/effects.ts:37 (VIGNETTE_EFFECT_WGSL effect)
- scenario: Request vignette({ amount: 1, feather: 0 }) for a hard falloff. The shader evaluates smoothstep(1, 1, d), whose equal-edge result is indeterminate. The zero-width falloff should have a defined hard threshold.
- evidence: read
- severity: low
- fix: packages/renderer/src/effects/builtins.ts
- size: function
- cause: unchecked degenerate smoothstep interval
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

<!-- done: 11 findings, files read: 10 -->
