## Named blend factors expose writable global renderer state
- where: packages/renderer/src/effects/compositeOp.ts:49 (blendFactorsOf)
- scenario: A caller takes the typed `BlendFactors` returned for `source-over` and sets its destination factor to `zero` to build a custom blend. The returned object is the shared operator entry, also held by the GPU's `PREMULTIPLIED` constant. Subsequent ordinary draws can overwrite prior color instead of blending over it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: public mutable reference to a shared operator entry
- confidence: sure

## Zero-feather vignette invokes undefined smoothstep behavior
- where: packages/renderer/src/effects/builtins.ts:49 (vignette fragment shader)
- scenario: Setting `feather: 0` for a hard cutoff makes both `smoothstep` edges equal to 1 on both backends. The shader has undefined results for this setting, including when interpolated feather reaches zero. A zero-width transition should have defined output.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/effects.ts
- size: function
- cause: degenerate smoothstep interval
- confidence: sure

## Effect target pooling never ages entries during ID-only rendering
- where: packages/renderer/src/effects/EffectTargets.ts:59 (reclaim)
- scenario: A headless renderer calls `renderIdsAsync` for successive canvas sizes without calling `render`. Each new size allocates a color, ID and stencil target, and releasing it only puts it on the free list. Old sizes accumulate until disposal because only the color entry point runs the pool's frame accounting. If a child throws while drawing an isolated group, its loan also accumulates on each retry.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: target reclamation is skipped at ID frame boundaries
- confidence: sure

## Deferred bitmap close leaves textures uploaded during the hold alive
- where: packages/renderer/src/images/bitmapHolds.ts:39 (holdImageBitmaps)
- scenario: An export holds an image draw command across an await. The image is evicted, which frees its old textures but keeps the bitmap open. Drawing the saved command uploads it again. Releasing the last hold closes the bitmap but leaves the new texture cached in each live renderer, potentially for as long as a caller retains the saved command.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: final close omits texture release
- confidence: sure

## Pixel dash lengths vary with the font size of outline text
- where: packages/renderer/src/glyphOutlineMesh.ts:62 (outlineGroupStrokeMesh)
- scenario: At the same view scale, use a one-pixel outline stroke with `dash: [100, 100]` on large glyphs at 128 and 140 screen units per em. Both scales round to 128 for ribbon width caching. A 100-unit dash becomes 109.375 screen units at the second size, and dash offset drifts by the same ratio.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dash conversion uses scale quantized for ribbon width
- confidence: sure

## Serialized missing vertex widths throw when drawing glyph outlines
- where: packages/renderer/src/glyphOutlineMesh.ts:84 (emLengths)
- scenario: An outline text stroke has per-anchor width overrides with gaps. Serializing a sparse `vertexWidths` array to JSON turns the gaps into null entries. Ordinary stroke tessellation treats those as the default width, but the outline path calls `scaleVertexWidth(null, k)` and throws on `entry.left` before tessellation.
- evidence: read
- severity: low
- fix: packages/paint/src/vertexWidth.ts
- size: line
- cause: length conversion dereferences a missing width override
- confidence: sure

## Aligned pixel strokes reinterpret glyph vertex widths under stretch
- where: packages/renderer/src/glyphOutlineMesh.ts:63 (outlineGroupStrokeMesh)
- scenario: Render an outline glyph with a pixel-width stroke, world-unit `vertexWidths` overrides, and a view stretched 4× horizontally. Center alignment passes the metric to the tessellator, which converts each world override according to its edge direction. Inner or outer alignment uses `strokeToPath` in the metric frame and forwards those same overrides unchanged. On a vertical glyph edge, an override then measures half as wide on screen as its world width under the 4× stretch should produce.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/outlineStrokeMeshCache.ts
- size: function
- cause: aligned stroke path loses directional conversion of world-unit overrides
- confidence: sure

## A color matrix with alpha bias paints the effect buffer's allocation padding
- where: packages/renderer/src/effects/effectPrelude.ts:62 (COMPOSITE_FRAG_SRC)
- scenario: Isolate a small opaque rectangle and set a color matrix with positive red and alpha biases. Cleared texels around the rectangle become visible red at composite time. The visible red rectangle extends over the buffer's 64-pixel allocation rounding, so the output can jump when the child grows past a bucket boundary, even where the group's actual painted area stays empty.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/composite.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: transparent scratch padding participates in alpha-bias compositing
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

<!-- done: 8 findings, files read: 10 -->
