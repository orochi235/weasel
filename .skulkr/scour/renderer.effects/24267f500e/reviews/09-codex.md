## Zero-feather vignette draws a feathered band
- where: packages/renderer/src/effects/builtins.ts:121 (vignette)
- scenario: Draw a full opaque 8192 × 8192 group with `vignette({ amount: 1, feather: 0 })`. The nearest corner texel center is inside the artificial 1/4096 falloff and gets partially shaded. The documented hard edge and the shaders' hard-edge branch leave texels with normalized distance below 1 unshaded.
- evidence: read
- severity: low
- fix: packages/renderer/src/effects/builtins.test.ts
- size: line
- cause: minimum feather bypasses the hard-edge branch
- confidence: sure

## Per-anchor colors change where an aligned glyph stroke is clipped
- where: packages/renderer/src/glyphOutlineMesh.ts:70 (outlineGroupStrokeMesh)
- scenario: Render large outline-tier text with an outer stroke and tight tracking so the right-hand ribbon of one glyph runs into the fill of the next. With a solid stroke, the outer cut is made per glyph before merging, so that piece of ribbon survives. Set every vertex color to the same solid color and the renderer instead merges the centered ribbons and clips them against the combined fill mesh, cutting away that same piece. Changing only the color source should leave the stroke geometry intact.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/text.ts, packages/renderer/src/cache/outlineStrokeMeshCache.ts
- size: design
- cause: per-glyph clipping and run-wide clipping disagree on overlapping glyphs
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

<!-- done: 2 findings, files read: 10 -->
