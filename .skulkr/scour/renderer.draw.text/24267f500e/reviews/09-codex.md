## Text layers accumulate across ID-only frames
- where: packages/renderer/src/draw/textLayer.ts:124 (TextLayers.endIdFrame)
- scenario: Call renderIds on a fresh renderer with a new immutable text-layer array for each label edit. Before any color frame, colorSerial and each ID-only layer's shown field both equal -1, so even layers untouched by subsequent ID frames are retained with their GPU buffers and geometries. Only layers actually shown by a color frame should get that exemption.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: matching sentinel values treated as a color-frame hit
- confidence: sure

## An aligned vertex-colored glyph stroke is clipped by its neighbors
- where: packages/renderer/src/draw/text.ts:124 (drawAlignedGlyphStroke)
- scenario: Set two glyphs in the same paint group close enough that the outside stroke of the first glyph reaches inside the second glyph's outline. With vertex colors, the first glyph's ribbon loses that part because both glyphs populate one stencil mask. An inner stroke can likewise keep part of a ribbon outside its own glyph where a neighbor covers it. The uncolored aligned stroke clips each glyph against its own outline before merging, so adding vertex colors changes the stroke geometry.
- evidence: read
- severity: low
- fix: packages/renderer/src/glyphOutlineMesh.ts, packages/renderer/src/draw/triangleCut.ts, packages/renderer/src/draw/alignedRibbon.ts
- size: design
- cause: one silhouette mask for independently aligned glyphs
- confidence: sure

## A wide custom-painted atlas text group samples the scratch edge past the paint coverage
- where: packages/renderer/src/draw/text.ts:313 (drawPaintedGlyphs)
- scenario: Draw a long line of small atlas glyphs with a spatially varying registered paint into a high-DPI viewport wider than the device's maximum texture side. The scratch pass caps its width at that limit, but the glyph draw still covers the whole group. The remaining glyphs sample the clamped edge of the scratch texture instead of evaluating the paint at their positions.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/scratchPass.ts
- size: design
- cause: scratch bounds capped independently of the glyph draw
- confidence: likely

## An aligned stroke cut can exceed its work budget on empty cells
- where: packages/renderer/src/draw/triangleCut.ts:166 (candidates)
- scenario: Apply an outer stroke to a detailed concave path with ink clustered around the edges of a large empty region. Wide ribbon triangles spanning the empty region can visit thousands of grid cells each. The loop charges only the number of entries in a cell, so it can keep visiting empty cells after the intended work limit would have moved the stroke to the stencil path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: grid cell visits omitted from work accounting
- confidence: likely

## A text stroke accepts one anchor-color array for glyphs with different outlines
- where: packages/renderer/src/draw/text.ts:103 (drawTextOutlineGroup)
- scenario: Author an outlined text run with a vertex-colored stroke and change its single glyph to a glyph with more outline anchors, or put both glyphs in the same run. The run's Stroke supplies one array to the merged mesh, whose anchor indices restart for each glyph. Vertices that reference anchors beyond the array interpolate undefined channels into NaNs in expandAnchorColors. The text stroke type should either express how colors are assigned per glyph or refuse the path-specific option.
- evidence: read
- severity: low
- fix: packages/text/src/layout/paintRuns.ts, packages/renderer/src/glyphOutlineMesh.ts, packages/renderer/src/draw/vertexColors.ts
- size: design
- cause: one path's anchor-color contract reused for a whole text run
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/uploadTexture.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 5 findings, files read: 6 -->
