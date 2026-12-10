## Mixed font sizes can leave small glyphs on the point-sampling path
- where: packages/renderer/src/draw/text.ts:216 (drawTextGroup)
- scenario: In one command, put large and small text in consecutive runs of the same atlas face and fill, with the large run first and both below the outline threshold. The paint grouper merges them across sizes. Growth and the batch shader choice come from the first large quad, so the small run can lose its area filtering and grown margins. Reversing the runs can give the same small glyphs area coverage at the same size.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintGroups.ts, packages/renderer/src/draw/textLayer.ts
- size: function
- cause: first-quad sampling decision on a mixed-size group
- confidence: sure

## A text layer can suppress area coverage for small instances
- where: packages/renderer/src/draw/textLayer.ts:181 (TextLayers.build)
- scenario: Open a group with a 40 px atlas glyph and follow it with 12 px glyphs in the same face and fill at DPR 1. Choose a face with no outlines and an atlas with 6 field units per em. The large glyph's probe is below 0.18 and the small glyphs are above 0.18. With no other probes, the layer selects the point-only program, so the vertex and fragment logic that would grow and area-filter those small instances never runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-quad probe controls a whole layer's shader selection
- confidence: sure

## Retained text layers hold atlas identifiers in recyclable paint groups
- where: packages/renderer/src/draw/textLayer.ts:178 (TextLayers.build)
- scenario: Keep drawing an immutable layer after its layout is evicted and its unpinned paint group is recycled into a group for an already-loaded outline-only face. The span still names the original atlas, but its readiness check calls ensureFontTexture on the outline-only face and returns false. The whole layer falls back to text-by-text rendering on every draw while that group stays recycled, even though the instance buffers and original atlas are ready.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: retained reference to a pooled read-only borrow
- confidence: sure

## Outlined text ignores per-anchor stroke colors
- where: packages/renderer/src/draw/text.ts:103 (drawTextOutlineGroup)
- scenario: Draw an outlined glyph with a solid white stroke paint and red per-anchor stroke colors. The merged ribbon is drawn through the ordinary paint-only fill path, so the stroke is white. Path strokes multiply the same stroke paint by the per-anchor colors.
- evidence: read
- severity: medium
- fix: packages/renderer/src/glyphOutlineMesh.ts
- size: design
- cause: text stroke merge and draw discard anchor colors
- confidence: sure

## A distant first label can make visible labels lose glyph precision
- where: packages/renderer/src/draw/textLayer.ts:143 (TextLayers.build)
- scenario: Build a layer whose first label is at x=2^28 and whose second label is visible at x=0, with a 12 px font and an identity view. The second label's corners are stored as float32 offsets from the first label, where adjacent representable values are 16 or 32 units apart. Its glyphs can collapse to zero width or jump by many pixels. Individual text commands keep those visible coordinates near zero.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/glyphLayer.ts, packages/renderer/src/gpu/webgpu/wgsl/glyphLayer.ts
- size: design
- cause: one float32 coordinate origin for every label in a layer
- confidence: sure

## Triangle-cut candidate enumeration bypasses the stroke work budget
- where: packages/renderer/src/draw/triangleCut.ts:52 (cutToTriangles)
- scenario: Render an aligned stroke on a large nonconvex path with many long, thin fill triangles whose boxes span much of the mesh. Building the grid inserts the same triangle into every cell covered by its box. Candidate lookup can then walk those duplicated entries repeatedly before the first charged classification of a ribbon triangle, including entries discarded as duplicates or box misses. The render thread can spend far more than the advertised cutoff before falling back to the stencil.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: budget omits grid construction and candidate discovery
- confidence: sure

## Cached model uniforms survive direct writes to a shared custom program
- where: packages/renderer/src/draw/uniforms.ts:200 (setProjAndModel)
- scenario: Draw a registered path paint, then issue a shader draw using the same registered program with a different u_model in its uniforms, then draw the path paint again with its original transform in the same frame. The shader command writes directly to the program. The second path draw compares its transform against the cached first transform and skips upload, leaving the shader command's model active. A direct write to another cached uniform can cause the same failure.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/customShader.ts, packages/renderer/src/draw/paintBind.ts
- size: function
- cause: uniform cache bypassed by custom uniform writes
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 7 findings, files read: 5 -->
