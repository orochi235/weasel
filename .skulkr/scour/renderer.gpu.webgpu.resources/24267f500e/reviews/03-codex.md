## Generating mipmaps for a target color makes its next render pass invalid
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:75 (createTarget)
- scenario: Create a 64×64 single-sampled target, draw into it, call generateMipmaps(target.color), then draw into the same target again → colorView returns the all-level sampling view, which WebGPU rejects as a render attachment. The render pass needs a level-zero view of the current backing texture.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.test.ts
- size: function
- cause: sampling and attachment views are shared
- confidence: sure

## Resolving into a mipmapped texture leaves old levels visible
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:196 (encodeResolve)
- scenario: Resolve a multisampled scene into a single-sampled target, generate its color mipmaps, then reuse it for a second resolve with different content → only level zero changes. A subsequent minified draw can sample the previous scene from the still-exposed mip chain. A level-zero write should invalidate those levels just as writeTexture does.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: resolve bypasses mip invalidation
- confidence: sure

## Odd-sized mip levels skip source texels
- where: packages/renderer/src/gpu/webgpu/wgpuUtility.ts:29 (MIP_WGSL)
- scenario: Generate mipmaps for a 3×2 texture with bright outer columns and a black center column → the single level-one texel samples horizontally at the center column and becomes black. The box filter described by generateMipmaps should include both outer columns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a single bilinear tap does not cover odd source footprints
- confidence: sure

## Stencil clear pipelines accumulate for masks with identical low eight bits
- where: packages/renderer/src/gpu/webgpu/wgpuUtility.ts:56 (UtilityDraws.clear)
- scenario: Repeatedly call clearStencilBits with 0x01 OR different high application mask bits → each distinct number creates and retains another GPU pipeline even though this attachment has eight stencil bits and all those calls perform the same clear. The key should use the effective eight-bit mask.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unnormalized stencil mask in cache key
- confidence: sure

## Replacing an active target's pixels leaves the pass drawing into the old texture
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:220 (writeTexture)
- scenario: Begin a pass on a single-sampled target, draw, call writeTexture(target.color, { width, height, data: null }) to reset its pixels at the same size, then draw again before ending the pass → the replacement changes the public texture handle but the open render pass still holds the original attachment. The later draw never appears when the caller samples target.color.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts
- size: function
- cause: backing texture swaps without rebinding an open attachment
- confidence: sure

## Viewport clipping misplaces custom vertices whose clip-space w differs from one
- where: packages/renderer/src/gpu/webgpu/wgsl/common.ts:23 (weasel_clip)
- scenario: A custom vertex function supplies clip x = 0.5 and w = 2. A viewport spanning x = -50 through 50 is clipped to x = 0 through 50, producing scale 2 and offset -1. The vertex should stay at pixel x = 12.5, but the shader places it at x = 25. The offset must be multiplied by w before perspective division.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: NDC offset applied directly in homogeneous clip space
- confidence: sure

## A valid vertex attribute list can be mistaken for custom shader functions
- where: packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:73 (declaresEntryPoints)
- scenario: Register a whole module whose vertex entry starts with @vertex @diagnostic(off, derivative_uniformity) fn vs. The detector requires fn immediately after @vertex, so wgslModuleOf wraps the module and appends entry points that call missing kit-style functions. The registered whole module should pass through unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stage detection assumes the vertex attribute comes last
- confidence: sure

## Zero vignette feather feeds coincident edges to smoothstep
- where: packages/renderer/src/gpu/webgpu/wgsl/effects.ts:37 (VIGNETTE_EFFECT_WGSL)
- scenario: Apply vignette({ amount: 1, feather: 0 }) to request zero transition width → both smoothstep edges become 1, so the shader relies on a zero denominator. A hard edge should return a defined factor, including where the computed distance rounds to 1.
- evidence: read
- severity: low
- fix: packages/renderer/src/effects/builtins.ts
- size: line
- cause: zero-width transition passed to smoothstep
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

<!-- done: 8 findings, files read: 10 -->
