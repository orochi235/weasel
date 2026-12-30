## A mutated scissor argument can leave stale mipmaps on WebGL
- where: packages/renderer/src/gpu/scissor.ts:15 (scissorIsEmpty)
- scenario: Begin a pass on a mipmapped color target with a mutable Rect covering the target. Set the caller's rect.width to zero while preparing the next pass, then draw in the current pass. WebGL still draws under the scissor it received at beginPass, but its mipmap invalidation reads the mutated rect and skips dropping the old levels. WebGPU snapshots the rect and invalidates those levels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: line
- cause: scissor invalidation reads the caller's mutable object
- confidence: sure

## An empty resolve invalidates the destination's mipmaps on WebGL
- where: packages/renderer/src/gpu/resolveTarget.ts:3 (checkResolveTarget)
- scenario: Resolve from a single-sampled target into a 64×64 mipmapped target at x=64, y=0 with a 16×16 copy. The copy lies wholly outside the destination. WebGPU clips and returns before touching the texture, while WebGL's clipped blit writes no pixel but still drops the destination's valid mip levels. Later minification changes even though the destination's pixels are unchanged.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: resolve preflight does not share clipping or empty-copy detection
- confidence: sure

## The resolve contract omits that WebGL discards multisampled source color
- where: packages/renderer/src/gpu/types.ts:336 (GpuDevice.resolve)
- scenario: Clear and draw a multisampled target, end the pass, then resolve the same image into two distinct single-sampled targets. The documented preconditions hold for both calls. WebGPU stores the multisampled source, but WebGL invalidates its color after the first resolve, so the second destination can receive undefined pixels. Callers need a portable guarantee or an explicit requirement to clear and redraw before the second resolve.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: design
- cause: backend source lifetime differs after resolve
- confidence: sure

## A zero-sized target rejects an attachment write at its declared size on WebGL
- where: packages/renderer/src/gpu/textureWrite.ts:36 (checkAttachmentWrite)
- scenario: Create a single-sampled target with width 0 and height 16 while a surface has collapsed, then clear its color texture with writeTexture and {width: 0, height: 16, data: null}. WebGL stores the 1×16 physical allocation size in the attachment and throws a RangeError for a resize. WebGPU retains the target's logical 0×16 dimensions on the texture and accepts the same write. The write matches the target's declared size.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgl/glResources.ts
- size: design
- cause: attachment validation compares against the physical placeholder size
- confidence: sure

## Looking up a sampler array's slot zero admits an indexed base-name write only on WebGL
- where: packages/renderer/src/gpu/samplerIndex.ts:9 (samplerSlot)
- scenario: A program has a two-element sampler array. Look up u_layers[0], using the name WebGL reports for an active sampler array, then call setTexture('u_layers', texture, 1). WebGL explicitly accepts the slot-zero lookup as authorization for this indexed base-name write. WebGPU rejects the bare name in lookedUpName before resolving the sampler slot, and slot one continues sampling the dummy texture. The same lookup and indexed setter should agree across backends.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: sampler alias lookup and slot resolution use different names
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

<!-- done: 5 findings, files read: 11 -->
