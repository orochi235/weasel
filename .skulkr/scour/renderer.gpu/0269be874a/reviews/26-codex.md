## Fractional scissor origins select different rows across backends
- where: packages/renderer/src/gpu/scissor.ts:5 (clampScissor)
- scenario: On an 8×8 target, use a scissor at x=0, y=0.5 with width=8 and height=1. GpuRect accepts the fractional position. WebGL passes y=0.5 directly to its integer scissor API, so it clips to bottom-up row 0. WebGPU clamps first and flips y to 6.5 before integer conversion, so it clips to top-down row 6, which is bottom-up row 1. A scissored clear can erase a different row after switching backends.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgl/glCache.ts, packages/renderer/src/gpu/webgpu/wgpuFrame.ts
- size: function
- cause: rounding after the origin flip
- confidence: sure

## The resolve contract allows reuse of multisampled color that WebGL discards
- where: packages/renderer/src/gpu/types.ts:336 (GpuDevice.resolve)
- scenario: Clear and draw one multisampled target, end the pass, then resolve it into two distinct single-sampled targets in succession. The interface documents that the source color is undefined until cleared and gives no post-resolve restriction. WebGPU preserves the multisampled color with storeOp 'store', so both copies get the rendered image. WebGL explicitly invalidates COLOR_ATTACHMENT0 after the first resolve, so the second copy can be undefined.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: design
- cause: backend-specific source lifetime
- confidence: sure

## A resolve that copies no pixels hides valid WebGL mipmaps
- where: packages/renderer/src/gpu/resolveTarget.ts:3 (checkResolveTarget)
- scenario: Generate mipmaps for the color of an 8×8 destination, enable mipmap sampling, then resolve an 8×8 source into it at x=8, y=0. The copy is entirely outside the destination. WebGPU's clipped extent is empty, so it keeps the mipmaps. WebGL blits no pixels but still calls dropTextureMips, so the next minified draw samples only level 0 even though all mip levels still describe the image.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: empty resolve still invalidates mips
- confidence: sure

## An accepted sampler slot can fail the program's presence check on WebGL
- where: packages/renderer/src/gpu/types.ts:189 (GpuProgram.has)
- scenario: With reflection off, look up only the base name u_layers of an active two-element sampler array. Both backends accept setTexture('u_layers[1]', texture). A caller that first checks has('u_layers[1]') gets true on WebGPU and false on WebGL, so it skips setting the valid slot on WebGL. GlProgram.has only checks exact keys, while its setter and the WGSL presence check both follow the base lookup.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: inconsistent sampler name resolution
- confidence: sure

## Uniform write validation ignores the destination's element type and shape
- where: packages/renderer/src/gpu/uniformTypes.ts:12 (uniformWriteLength)
- scenario: Look up a float uniform and call set('u_alpha', 'float', [0.25, 0.75]). The input has whole float elements and passes the range check. WebGL issues uniform1fv with two values for a non-array uniform, which fails with INVALID_OPERATION and leaves its old value. WebGPU writes 0.25 and ignores the second value. A second discrepancy arises for set('u_color', 'float', [0.25]) on a vec4 uniform: WebGL rejects the setter and WebGPU changes the first component.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: validation checks only the source range
- confidence: sure

## Zero-width target attachments disagree on the size accepted by whole writes
- where: packages/renderer/src/gpu/textureWrite.ts:36 (checkAttachmentWrite)
- scenario: Create a single-sampled 0×8 target while a surface has no horizontal space and clear its color texture with writeTexture(color, { width: target.width, height: target.height, data: null }). Both backends allocate 1×8 physical storage and report a 0×8 target. WebGL records the physical width on the color texture, so the shared check throws. WebGPU records the logical width and accepts the same write.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgl/glResources.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts, packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: design
- cause: physical and logical attachment extents are conflated
- confidence: sure

## Files read

packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/resolveTarget.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/scissor.ts
packages/renderer/src/gpu/textureSize.ts
packages/renderer/src/gpu/textureWrite.ts
packages/renderer/src/gpu/types.ts
packages/renderer/src/gpu/uniformTypes.ts
packages/renderer/src/gpu/vertexLayout.ts

<!-- done: 6 findings, files read: 11 -->
