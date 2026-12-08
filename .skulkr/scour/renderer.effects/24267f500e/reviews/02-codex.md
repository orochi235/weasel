## Zero feather gives vignette an undefined falloff
- where: packages/renderer/src/effects/builtins.ts:49 (vignette)
- scenario: Set feather to 0 for a hard edge, such as by dragging a feather control to zero. Both smoothstep bounds become 1, so the shader has undefined results instead of a defined hard cutoff. A sufficiently small positive feather can also round the lower bound to 1 in shader arithmetic.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgsl/effects.ts
- size: line
- cause: degenerate smoothstep interval
- confidence: sure

## Isolated color matrices with an alpha bias paint the scratch buffer's padding
- where: packages/renderer/src/effects/effectPrelude.ts:62 (COMPOSITE_FRAG_SRC)
- scenario: Isolate a 10 × 10 rectangle at (10, 10) on a 200 × 200 canvas and use a color matrix that adds 0.5 to alpha. The compositor turns untouched transparent pixels in the rounded 64 × 64 effect target into visible black. Changing the bounds or adding an unbounded effect changes the size of the unwanted rectangle. The matrix should color the isolated result without making allocator padding visible.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/composite.ts, packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: function
- cause: alpha bias applies to untouched texels
- confidence: sure

## Aligned pixel-width glyph strokes measure authored lengths in the stretched frame
- where: packages/renderer/src/glyphOutlineMesh.ts:62 (outlineGroupStrokeMesh)
- scenario: Draw an outline glyph with a 2 px stroke and a trim end given as a world length. Apply a nonuniform transform, then switch from center to inner alignment. The center tessellator resolves the trim on the original em-space contour. The aligned branch transforms the contour into the stroke metric first through strokeToPath, then resolves the same em-space trim value against that transformed contour. The visible endpoint shifts along the glyph, although alignment should only move the stroke across its edge. Per-anchor world widths passed along the same path also miss the normal-dependent conversion the center branch performs.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/outlineStrokeMeshCache.ts, packages/stroke/src/strokeToPath.ts
- size: design
- cause: aligned branch measures authored lengths after changing coordinate spaces
- confidence: sure

## Releasing a bitmap hold leaves textures uploaded during the hold alive
- where: packages/renderer/src/images/bitmapHolds.ts:39 (holdImageBitmaps)
- scenario: Hold an export bitmap, release its cache entry while the hold is open, then draw the export's saved command on a live renderer. The draw uploads the still-open bitmap again after closeDropped freed its original texture. Releasing the final hold closes the bitmap but leaves the re-uploaded texture allocated until the bitmap is collected and the renderer begins another frame, or the renderer is disposed. A caller retaining its old command list keeps an unusable texture alive.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: deferred close skips texture cleanup
- confidence: sure

## A long-running bitmap hold retains evictions from unrelated scenes
- where: packages/renderer/src/images/bitmapHolds.ts:14 (closeDropped)
- scenario: While one export awaits resources, scroll through a large photo collection in another scene. Each decoded bitmap evicted from the global image cache is added to the strong closeLater set, even if no draw command still references it. The cache can repeatedly evict down to its budget while decoded memory grows with every unrelated eviction until the export releases its hold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred close strongly retains all global evictions
- confidence: sure

## Dropping one cache name closes a bitmap still stored under another
- where: packages/renderer/src/images/bitmapHolds.ts:12 (closeDropped)
- scenario: A custom loader deduplicates two URLs for the same photo and returns the same ImageBitmap for both. Once both names are ready, release one. closeDropped closes the bitmap immediately, or on release of the last hold, although the second cache entry still returns it as ready. Drawing the second name then produces no image. The cache should keep the bitmap usable until its final owning entry goes away.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: bitmap disposal tracks drops without counting remaining owners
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

<!-- done: 6 findings, files read: 10 -->
