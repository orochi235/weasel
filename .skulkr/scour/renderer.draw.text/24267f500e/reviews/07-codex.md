## Outer triangle cuts can exhaust memory despite their work budget
- where: packages/renderer/src/draw/triangleCut.ts:54 (cutToTriangles)
- scenario: Render a complex outer-aligned dashed path whose long miter tips and exterior ribbon triangles extend past the fill's grid. Each ribbon triangle with no candidates consumes zero work and is copied into fresh output vertices and indices. The cut can therefore duplicate an arbitrarily large ribbon even with the work budget exhausted, instead of handing the stroke to the stencil.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ribbon traversal and emission are uncharged
- confidence: sure

## Picking-only text layers survive every subsequent picking frame
- where: packages/renderer/src/draw/textLayer.ts:126 (endIdFrame)
- scenario: Use a fresh renderer for repeated renderIds calls, supplying new immutable text arrays as labels change. Before any color render, colorSerial is -1 and every built layer's shown is also -1. Old layers therefore survive all ID-frame sweeps, retaining their arrays, vertex buffers and geometry until a color render or disposal. An ID sweep should retain a layer from the last color frame only when there has actually been one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unset color serial matches unset layer serial
- confidence: sure

## One scratch paint region truncates wide atlas text
- where: packages/renderer/src/draw/text.ts:313 (drawPaintedGlyphs)
- scenario: Draw a long line of small text filled by a registered shader paint across a wide device-pixel target or effect window, with the visible span exceeding imageCache.maxTextureSide. The scratch renderer caps the region's dimensions, but this function sends every glyph to sample that one texture. Glyphs beyond the cap sample clamped edge colors instead of the paint at their own positions. Pattern and gradient programs bound directly do not have this restriction.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/scratchPass.ts
- size: design
- cause: one capped scratch region for the entire group
- confidence: likely

## One per-anchor stroke palette cannot reliably follow mixed glyph outlines
- where: packages/renderer/src/draw/text.ts:103 (drawTextOutlineGroup), packages/renderer/src/draw/vertexColors.ts:37 (expandAnchorColors)
- scenario: Apply a TextRun stroke with an RGBA palette sized to the outline of the first glyph, then append a glyph with more anchors in the same run. The text API accepts Stroke, and the renderer applies its one palette to every glyph. The second glyph indexes past that palette, writing NaNs into its stroke colors. The text API needs to exclude path-specific palettes or define how each glyph receives a complete palette.
- evidence: read
- severity: low
- fix: packages/text/src/runs/resolveRuns.ts, packages/renderer/src/glyphOutlineMesh.ts
- size: design
- cause: path-anchor palette reused across unrelated contours
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/uploadTexture.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 4 findings, files read: 6 -->
