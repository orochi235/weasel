## Cached text layers keep recyclable atlas descriptors
- where: packages/renderer/src/draw/textLayer.ts:178 (TextLayers.build)
- scenario: Build a layer from a baked font, evict its runs from the text cache, then churn enough distinct layouts to evict the structural entry and reuse its pooled paint group for a different font. The layer still binds its original atlas ID, but its per-frame texture check now uploads the other font or fails and falls back if the recycled group became an outline group. The original batch should keep checking its own font.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: retained pooled paint group
- confidence: sure

## A large first glyph disables area coverage for smaller text in the same paint group
- where: packages/renderer/src/draw/text.ts:219 (drawTextGroup)
- scenario: Render a large heading followed by tiny body text in one command with the same baked face, page and solid paint. Paint grouping merges the two sizes. When the heading clears the area threshold but the body needs area sampling, the first quad selects the point-only program and no expansion for either size. The body loses filtering and edge coverage it gets when drawn separately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint group assumed to have one glyph scale
- confidence: sure

## A texture-painted mixed-size run also uses the first glyph's quad expansion
- where: packages/renderer/src/draw/text.ts:281 (drawPaintedGlyphs)
- scenario: Render a large glyph followed by tiny glyphs in the same face and gradient. All use the large glyph's zero growth, so the tiny glyphs' area-filtered fragments are clipped to their original quad and can sample beyond their atlas cell. When the tiny glyph is first, the whole group instead carries expanded quads. Growth and cell bounds should follow the size of each glyph.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one growth decision for mixed glyph scales
- confidence: sure

## The triangle-cut budget does not cover repeated grid scans
- where: packages/renderer/src/draw/triangleCut.ts:161 (candidates)
- scenario: Clip a wide aligned stroke against a detailed concave polygon whose triangulation contains many long diagonals. Fill triangle boxes can populate much of the 64-by-64 grid, and a wide ribbon triangle can scan the same entries across thousands of cells before any budget is charged. Even candidates rejected by the bounding-box test can cost many scans. The stencil fallback should kick in before that search can monopolize a frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: broad-phase work omitted from cut budget
- confidence: sure

## ID-only rendering retains obsolete text layers indefinitely
- where: packages/renderer/src/draw/textLayer.ts:274 (drawTextLayer)
- scenario: Repeatedly call renderIds or renderIdsAsync on visible, changing solid atlas text layers, supplying a new immutable texts array for each revision. Each pick frame uploads and inserts a layer into the strong map. ID frames never call TextLayers.endFrame, so all old arrays and GPU instance buffers accumulate until a color render advances the cache or the renderer is disposed.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: ID frames use cache without advancing its lifetime
- confidence: sure

## Text layers lose subpixel glyph geometry far from the first command
- where: packages/renderer/src/draw/textLayer.ts:248 (InstanceWriter.group)
- scenario: Place a label near x=0 and another near x=16777216 in a single atlas text layer, then pan to the second label. Its quad edges are written as float32 offsets from the first label, where the spacing between adjacent representable x coordinates is two pixels. Fractional placement and glyph width are lost before panning. Individual text commands apply the pan in doubles before writing screen-space vertices and retain those details.
- evidence: read
- severity: low
- fix:
- size: design
- cause: single float32 coordinate frame for the entire layer
- confidence: sure

## An intervening custom shader can leave a cached paint projection stale
- where: packages/renderer/src/draw/uniforms.ts:170 (setProjAndModel)
- scenario: Use a registered program for a custom path paint, then use the same program in a shader command inside an isolated group with a smaller target window, then use the path paint again on the canvas. The shader command writes the window projection directly to the program. The second paint bind sees the original canvas projection in the cache and skips restoring it, so it draws with the window projection.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/customShader.ts
- size: function
- cause: direct uniform setters bypass the per-program cache
- confidence: sure

## Instanced text may omit the area shader for small glyphs after large ones
- where: packages/renderer/src/draw/textLayer.ts:181 (TextLayers.build)
- scenario: Upload an instanced layer whose only paint group mixes a larger leading glyph with much smaller glyphs of the same baked face and paint. The layer records one area probe from the large quad and selects the point shader at a zoom where the small quads need area coverage. The vertex shader can make a per-glyph growth decision only after the layer selects its area variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete area probes for mixed-size paint groups
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 8 findings, files read: 5 -->
