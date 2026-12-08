## A zero-feather vignette evaluates smoothstep with equal edges
- where: packages/renderer/src/effects/builtins.ts:49 (vignette fragment shader)
- scenario: Set feather to 0 to collapse the falloff to a hard edge. The GLSL and WGSL shaders both evaluate smoothstep(1, 1, d), whose result is undefined with equal edges. The effect can produce invalid color instead of leaving the interior unchanged and applying a step at the edge.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgsl/effects.ts
- size: line
- cause: degenerate smoothstep interval
- confidence: sure

## A dropped bitmap uploaded during a hold keeps its new GPU texture after the hold ends
- where: packages/renderer/src/images/bitmapHolds.ts:39 (holdImageBitmaps release)
- scenario: Hold a cached bitmap for an async export, release its image source while the export awaits, then draw the held bitmap into a renderer that stays alive. The draw can upload the still-open bitmap after closeDropped removed its old textures. Releasing the hold closes the bitmap but leaves the new GPU texture allocated until the bitmap is collected and a later frame drains the deletion queue, or the renderer is disposed. A retained command containing the closed bitmap can keep the texture pinned.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: deferred close skips texture cleanup
- confidence: sure

## A missing per-anchor width can crash outlined text rendering
- where: packages/renderer/src/glyphOutlineMesh.ts:84 (emLengths)
- scenario: Load outlined text whose stroke has vertexWidths [4, null, 8], as produced when a sparse width array is serialized to JSON. The stroke's width should supply the missing entry, as it does for path strokes through vertexHalfWidths. The glyph conversion maps the null through scaleVertexWidth, which reads its left property and throws before tessellation. An explicit undefined entry from a JavaScript caller triggers the same throw.
- evidence: read
- severity: medium
- fix: packages/paint/src/vertexWidth.ts
- size: line
- cause: width scaling dereferences missing entries
- confidence: sure

## Aligning a pixel-width glyph stroke changes its world-space trim and anchor widths
- where: packages/renderer/src/glyphOutlineMesh.ts:63 (outlineGroupStrokeMesh)
- scenario: Draw an outlined glyph with a long first horizontal edge under a scale of 2× horizontally and 0.5× vertically, a screen-pixel stroke width, and trim.end set to an absolute world length on that edge. With a centered stroke the trim is resolved on the glyph path before the metric is applied. Switching to inner or outer alignment sends the path through strokeToPath with a frame, where trim is resolved after the path is stretched. The trim now ends halfway along the previous world-space distance. Explicit vertexWidths similarly become widths in the metric space on the aligned branch, despite being world widths.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/outlineStrokeMeshCache.ts
- size: function
- cause: aligned stroke resolves world lengths in the screen metric
- confidence: sure

## Merging glyph stroke meshes drops per-anchor stroke colors
- where: packages/renderer/src/glyphOutlineMesh.ts:146 (mergeGlyphMeshes)
- scenario: Give a one-glyph text run a centered outline stroke with a placeholder solid paint and different RGBA colors at the anchors of the glyph outline. The stroke tessellator produces anchor interpolation data, but the glyph merge discards it and the text draw paints the entire ribbon with the placeholder. The same stroke on a path uses the per-anchor colors.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/text.ts
- size: design
- cause: merged stroke loses anchor interpolation data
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
<!-- done: 5 findings, files read: 10 -->
