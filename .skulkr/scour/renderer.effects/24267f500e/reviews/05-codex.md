## A zero-width vignette falloff invokes undefined shader behavior
- where: packages/renderer/src/effects/builtins.ts:49 (VIGNETTE_FRAG, vignette)
- scenario: Set `vignette({ amount: 0.8, feather: 0 })`, for example with a slider at its minimum. Both shaders call `smoothstep(1, 1, d)`, which has undefined results for equal edges. The built-in should define a deterministic hard-edge limit for zero feather.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgsl/effects.ts
- size: function
- cause: degenerate smoothstep interval
- confidence: sure

## Aligned pixel strokes measure glyph trim and anchor widths in the wrong space
- where: packages/renderer/src/glyphOutlineMesh.ts:62 (outlineGroupStrokeMesh)
- scenario: Draw an outlined glyph with `width: { px: 2 }`, `trim: { end: { length: 8 } }` and a view scaling x by 4 and y by 1. A horizontal contour is stretched by 2 in the normalized stroke metric. With center alignment the trim is resolved on the original contour. Switching to inner alignment sends the same em-space trim to `strokeToPath`, which has already stretched the contour, so the trim ends halfway along the intended horizontal reach. Explicit world-unit anchor widths also lose their direction-dependent conversion on the aligned path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/outlineStrokeMeshCache.ts
- size: function
- cause: aligned tessellation converts the path to metric space before resolving world lengths
- confidence: sure

## Releasing an image hold leaves textures uploaded during the hold alive
- where: packages/renderer/src/images/bitmapHolds.ts:39 (holdImageBitmaps)
- scenario: Keep commands under a hold, evict their bitmap with `releaseImage`, then render those commands again on a renderer that stays mounted. The first drop frees the old texture and the later draw uploads a replacement from the still-open bitmap. Final release closes the bitmap but leaves that replacement allocated until source GC and a later frame, or renderer disposal. Keeping the commands also keeps the closed bitmap reachable, so GC cannot reclaim the texture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: deferred close skips final texture cleanup
- confidence: sure

## Merging a rebased glyph mesh drops its em-space origin
- where: packages/renderer/src/glyphOutlineMesh.ts:137 (mergeGlyphMeshes)
- scenario: Register a custom outline parser that emits a glyph contour such as `M20000 0 L20001 0 L20001 1 Z`. The path parser rebases these coordinates, and the tessellator records the offset in `mesh.origin`. Merging reads only the relative vertices and draws the contour near the pen instead of at its authored offset. The mesh origin belongs in the em-space point before shear, scale and rotation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mesh-local offsets treated as absolute em coordinates
- confidence: sure

## Files read

packages/renderer/src/effects/EffectTargets.ts
packages/renderer/src/effects/builtins.ts
packages/renderer/src/effects/composite.ts
packages/renderer/src/effects/compositeOp.ts
packages/renderer/src/effects/effectPrelude.ts
packages/renderer/src/effects/types.ts
packages/renderer/src/glyphCorners.ts
packages/renderer/src/glyphOutlineMesh.ts
packages/renderer/src/images/bitmapHolds.ts
packages/renderer/src/images/bitmapNames.ts

<!-- done: 4 findings, files read: 10 -->
