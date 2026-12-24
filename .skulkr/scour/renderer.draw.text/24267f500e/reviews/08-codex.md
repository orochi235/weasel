## One text stroke color array cannot address the outlines in a mixed-glyph run
- where: packages/renderer/src/draw/text.ts:101 (drawTextOutlineGroup)
- scenario: Start with the four-anchor A and its 16-component stroke color array used by the outline draw test. Edit the text to add a glyph with more than four anchors while preserving its run style. The renderer sends the same array to every glyph's local anchor indices, so the added glyph can read absent components and generate NaN colors. A text stroke needs a defined color mapping for each glyph or a type that excludes path-anchor colors from text styles.
- evidence: read
- severity: medium
- fix: packages/renderer/src/glyphOutlineMesh.ts, packages/renderer/src/draw/vertexColors.ts
- size: design
- cause: path-local colors reused across unrelated glyph outlines
- confidence: sure

## Text layer spans can lose pixel-sized detail when zoomed near the far end
- where: packages/renderer/src/draw/textLayer.ts:303 (InstanceWriter.group)
- scenario: Put two atlas-only labels 60,000 world units apart in one layer and zoom 256× onto the second. Its corners are uploaded as float32 offsets near 60,000, where adjacent representable values are 1/256 world units apart. The upload rounds away subpixel corner placement before the GPU applies the camera, so the second label can shift or change width by a screen pixel as compared with drawing the same commands individually.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/glyphLayer.ts
- size: design
- cause: span offsets quantized before camera cancellation
- confidence: sure

## An ID-frame rebuild forgets that a text layer belongs to the last color frame
- where: packages/renderer/src/draw/textLayer.ts:103 (TextLayers.layerFor)
- scenario: Draw a text layer in a color frame, let a glyph bake advance the generation, and draw the layer in an ID frame. Its replacement starts with shown = -1. A subsequent ID frame that omits it frees the replacement even though the last color frame drew the layer. The next color draw must build it again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: last color frame stamp dropped on replacement
- confidence: sure

## Triangle cut work limit skips empty grid visits and fill preprocessing
- where: packages/renderer/src/draw/triangleCut.ts:167 (candidates)
- scenario: Apply an outer stroke to a compound path with many separated small contours and long ribbon triangles whose bounding boxes span the empty spaces. Every empty grid cell visited costs zero budget, so the actual search can do far more than the advertised maximum. A dense imported path also runs through all of buildTriangles and allocates its plane and box lists before the grid entry limit can reject it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: work charged only after some loops and allocations
- confidence: sure

## Vertex colors change where an aligned text stroke is drawn on overlapping glyphs
- where: packages/renderer/src/draw/text.ts:125 (drawAlignedGlyphStroke)
- scenario: Draw two copies of an outlined capital with negative letter spacing so they overlap and give the run an outer stroke. With a solid stroke the renderer cuts each ribbon against its own glyph in outlineStrokeMeshCache. Give every anchor the same white multiplier and the renderer instead writes the union of the two fills to one stencil. The outer portion of either stroke crossing into the other glyph disappears, even though the white multiplier should preserve the original appearance.
- evidence: read
- severity: medium
- fix: packages/renderer/src/glyphOutlineMesh.ts
- size: design
- cause: shared silhouette for individually aligned glyph strokes
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/uploadTexture.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 5 findings, files read: 6 -->
