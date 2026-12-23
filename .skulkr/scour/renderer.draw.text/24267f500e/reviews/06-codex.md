## Triangle cutting can traverse millions of grid cells after spending zero work
- where: packages/renderer/src/draw/triangleCut.ts:169 (candidates)
- scenario: Stroke a compound path with an inner or outer alignment and many long, thin diagonal contours passing through the empty center between two clusters of filled contours. Each ribbon triangle's bounding box can span many empty grid cells. The cutter visits every cell in each box, but empty cells cost zero, so this work can blow past the limit meant to send expensive cuts to the stencil.
- evidence: read
- severity: low
- size: line
- cause: the search budget charges triangle entries only
- confidence: sure

## Picking alone retains every text layer it has ever uploaded
- where: packages/renderer/src/draw/textLayer.ts:126 (endIdFrame)
- scenario: A renderer used for offscreen picking calls renderIds repeatedly with new immutable text arrays, before any color render. Both colorSerial and each new layer's shown start at -1. The eviction condition therefore treats all old ID-only layers as belonging to the last color frame, retaining their GPU buffers and geometry until a color render or disposal.
- evidence: read
- severity: medium
- size: line
- cause: the sentinel for never shown also matches the sentinel for no color frame
- confidence: sure

## A zoomed text layer loses glyph placement precision far from the first line
- where: packages/renderer/src/draw/textLayer.ts:309 (InstanceWriter.group)
- scenario: Draw a long code view as one layer with its first line at y=0 and a visible line near y=60000. Pan to that line and magnify it by 256 with atlas rendering enabled. The span still uses y=0 as its origin, so glyph corners near y=60000 are quantized to 1/256 of a layer unit before the view transform and can shift by up to half a screen pixel. The GPU can round again when multiplying the large local coordinate and then applying the span translation. Separate text commands place those corners in doubles before storing screen coordinates.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/glyphLayer.ts, packages/renderer/src/gpu/webgpu/wgsl/glyphLayer.ts
- size: design
- cause: the span reach bounds local rounding without accounting for zoom or cancellation
- confidence: sure

## A colored aligned glyph stroke clips against neighboring glyphs
- where: packages/renderer/src/draw/text.ts:124 (drawAlignedGlyphStroke)
- scenario: Draw two tightly spaced copies of a glyph with the same vertex-colored outer stroke, close enough for the first glyph's doubled ribbon to reach the second glyph's fill. The stencil is the union of both glyph fills, so the second glyph removes part of the first glyph's outer stroke. An equivalent uniform-colored stroke is clipped against each glyph's own fill before the ribbons are merged and retains that part.
- evidence: read
- severity: medium
- size: function
- cause: the merged stencil loses the association between a ribbon and its glyph
- confidence: sure

## Text strokes accept per-anchor colors without a way to match varying glyph topology
- where: packages/renderer/src/draw/text.ts:103 (drawTextOutlineGroup)
- scenario: Set one outlined run with per-anchor stroke colors sized for its first glyph, then append a glyph with more outline anchors, such as replacing an I-only label with IO. The same color array is read at both glyphs' anchor indices. The extra anchors read undefined and interpolate NaN into the GPU color buffer. The text run uses the general Stroke type, whose color array is defined for the anchors of a caller-supplied path, but the caller supplies text and the renderer chooses the outlines.
- evidence: read
- severity: medium
- fix: packages/renderer/src/glyphOutlineMesh.ts, packages/text/src/layout/paintRuns.ts
- size: design
- cause: a path-specific color array is reused across glyphs with different anchor counts
- confidence: sure

## Wide custom-painted atlas text samples the scratch texture beyond the painted area
- where: packages/renderer/src/draw/text.ts:313 (drawPaintedGlyphs)
- scenario: Draw a long run with a registered paint that varies horizontally, such as a stacked paint containing a gradient, on a target whose visible text region exceeds the scratch texture's maximum side. The scratch pass caps its width, but the draw still emits every glyph quad with that one scratch texture. Glyphs beyond the painted window sample its edge instead of the paint at their position.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/scratchPass.ts
- size: design
- cause: scratch allocation is capped without splitting the glyph draw to match
- confidence: likely

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/uploadTexture.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 6 findings, files read: 6 -->
