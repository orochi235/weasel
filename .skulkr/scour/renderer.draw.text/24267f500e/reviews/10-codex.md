## An earlier glyph's stroke paints over the next glyph's fill
- where: packages/renderer/src/draw/text.ts:90 (drawTextOutlineGroup)
- scenario: Set "AA" in one outlined run with a contrasting stroke and negative letter spacing so the first A's stroke overlaps the second A's fill. Both glyphs enter the same paint group. The renderer paints both fills and then both strokes, placing the first A's stroke over the later A. The later glyph's fill should cover the earlier glyph's stroke where they overlap, as it would if a paint change caused the glyphs to be drawn in separate groups.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintGroups.ts
- size: design
- cause: grouping ignores fill/stroke ordering within an overlapping group
- confidence: sure

## Text strokes accept contour markers that the renderer discards
- where: packages/renderer/src/draw/text.ts:100 (drawTextOutlineGroup)
- scenario: Give an outlined text run a normal white fill and a red stroke with a registered `markerMid`. The run's stroke type accepts the marker and run resolution preserves it, but the outline stroke mesh explicitly removes all markers and the text draw has no marker pass. The text stroke type should reject these fields if glyph contours do not support markers.
- evidence: read
- severity: low
- fix: packages/text/src/runs/resolveRuns.ts, packages/text/src/runs.ts, packages/text/src/textStyle.ts
- size: design
- cause: text reuses path stroke fields that its draw path ignores
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/uploadTexture.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 2 findings, files read: 6 -->
