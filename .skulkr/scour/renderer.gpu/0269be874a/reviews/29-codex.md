## Resolving a multisampled target consumes its color on WebGL
- where: packages/renderer/src/gpu/types.ts:338 (GpuDevice.resolve)
- scenario: Clear and draw once into a multisampled target, then resolve it into two distinct single-sampled targets outside the pass. The contract gives callers a valid source after the clear without saying that the first resolve consumes it. WebGPU can copy the same color to both destinations. WebGL invalidates the multisampled color after the first resolve, so the second destination can get undefined pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: design
- cause: source lifetime differs between backends
- confidence: sure

## An empty resolve drops destination mipmaps on WebGL
- where: packages/renderer/src/gpu/resolveTarget.ts:3 (checkResolveTarget)
- scenario: Generate mipmaps on a single-sampled destination's color, then resolve a distinct single-sampled source wholly past its right edge (for example, copy a 4×4 region to x=8 of an 8×8 destination). No destination texels change. WebGL still drops the destination's mipmaps, so the next minified draw samples level 0. WebGPU clips the copy to zero and retains the valid chain.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: the no-op resolve region is recognized only on WebGPU
- confidence: sure

## Fractional scissor origins select different pixel rows across backends
- where: packages/renderer/src/gpu/scissor.ts:5 (clampScissor)
- scenario: Clear an 8×8 target with a scissor of `{ x: 0, y: 0.5, width: 8, height: 1 }`, as when centering a one-pixel strip relative to a fractional layout edge. GL's integer scissor conversion truncates the bottom-left y to 0. WebGPU flips first, then its integer conversion truncates the top-left y of 6.5 to 6, which clears bottom-left row 1. The shared pixel rect needs the same interpretation on both backends.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgl/glCache.ts
- size: function
- cause: integer conversion occurs on opposite sides of the y flip
- confidence: sure

## Reusing a mutable scissor rect can leave stale WebGL mipmaps
- where: packages/renderer/src/gpu/types.ts:329 (GpuDevice.setScissor)
- scenario: Generate mipmaps for a target's color, pass a mutable 8×8 rect to `setScissor`, and then set that object's width to 0 while preparing the next scissor. Draw before calling `setScissor` again. GL still draws with the previously set 8×8 scissor, but `dropPassMips` reads the mutated object and leaves the old mip levels enabled. WebGPU snapshots the rect at the setter.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: line
- cause: the GPU scissor and mip invalidation read different copies
- confidence: sure

## Attachment writes disagree about the size of a collapsed target
- where: packages/renderer/src/gpu/textureWrite.ts:35 (checkAttachmentWrite)
- scenario: A caller creates a 0×16 target for a collapsed surface and resets its color with `writeTexture(target.color!, { width: target.width, height: target.height, data: null })`. WebGL records a 1×16 color attachment and throws for the logical 0×16 write. WebGPU records a logical 0×16 attachment backed by the same 1×16 allocation and accepts the reset. Both backends intentionally support allocating a target with a zero side.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgl/glResources.ts
- size: design
- cause: the attachment guard compares storage dimensions on WebGL and logical dimensions on WebGPU
- confidence: sure

## A zero-instance draw discards valid WebGL mipmaps
- where: packages/renderer/src/gpu/types.ts:331 (GpuDevice.draw)
- scenario: With mipmaps already generated for the target's color, issue a draw with color writes enabled and an instance count from an empty visible-instance list. WebGPU returns immediately. WebGL drops the mip levels before issuing a zero-instance draw, so subsequent minified reads fall back to level 0 even though the draw wrote no pixels. The same occurs with a zero index count.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: line
- cause: mip invalidation precedes the no-work draw
- confidence: sure

## The pass clear contract omits that a color clear erases pick IDs
- where: packages/renderer/src/gpu/types.ts:121 (GpuPassDesc.clear)
- scenario: Draw pick IDs into a target with `ids: true`, then start another pass with `clear: { color: true }` to repaint the visual color while reusing the ID buffer. The clear description names color and stencil and the API otherwise distinguishes color attachment 0 from the ID attachment. Both backends clear the IDs inside the scissor too. A later `readIds` reports no hits there unless the caller redraws IDs.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts
- size: line
- cause: the clear contract omits its effect on attachment 1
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

<!-- done: 7 findings, files read: 11 -->
