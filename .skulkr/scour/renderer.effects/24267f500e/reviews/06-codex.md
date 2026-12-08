## A zero-feather vignette has undefined shader output
- where: packages/renderer/src/effects/builtins.ts:49 (vignette)
- scenario: Set `vignette({ amount: 0.6, feather: 0 })` to collapse the falloff to a hard edge. Both shaders call `smoothstep(1.0, 1.0, d)`, which has undefined results for equal edges. Pixels can receive an invalid shade instead of a defined hard-edge result.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgsl/effects.ts
- size: function
- cause: degenerate smoothstep interval
- confidence: sure

## Changing outline stroke alignment changes the meaning of world-length trims and vertex widths
- where: packages/renderer/src/glyphOutlineMesh.ts:62 (outlineGroupStrokeMesh)
- scenario: Draw a glyph with a 2px stroke under a 4× horizontal stretch and end the stroke halfway along its horizontal top edge with a world-length trim. The center-aligned stroke stops at the specified world distance. Switching to inner alignment makes the same trim stop earlier along the edge, because the outline cache interprets the supplied length in the stretched metric. Explicit world-unit vertex widths also change magnitude on the aligned path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/outlineStrokeMeshCache.ts
- size: function
- cause: aligned stroke transforms the path before interpreting world lengths
- confidence: sure

## Dropping one image-cache entry closes a bitmap still owned under another name
- where: packages/renderer/src/images/bitmapHolds.ts:12 (closeDropped)
- scenario: A custom loader deduplicates two URLs for the same asset and returns the same decoded ImageBitmap for both, transferring ownership to the cache. Release either URL while the other stays in use. The drop closes the bitmap, or schedules its close until the last hold ends. The other URL still reports ready but returns a closed bitmap. The bitmap should stay usable while either cache entry owns it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: a per-entry drop is treated as the last release of the bitmap
- confidence: sure

## Pick-only rendering keeps old effect targets after their sizes go out of use
- where: packages/renderer/src/effects/EffectTargets.ts:52 (release)
- scenario: Use a renderer only for `renderIds` or `renderIdsAsync`, resizing it between calls. The root pick target is acquired at each full buffer size and returned to the pool. The pool only deletes unused sizes in `reclaim`, which the color-frame path calls and the ID-frame path skips. The color, stencil, and ID allocations at all prior sizes stay live until disposal or an ordinary color render.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: ID frames never advance the shared pool's reclamation cycle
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
