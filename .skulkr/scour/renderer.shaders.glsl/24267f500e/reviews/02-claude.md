# Findings: renderer.shaders_2

No defect I would defend survived checking. Candidates I traced and dropped, with the reason:

- `glyphPaint.ts` `v_glyphMode` omits batchFill's `% PAINT_MODES`: `drawPaintedGlyphs` (`draw/text.ts`) packs only slot 1 and the mode, with no matrix or hull bits, so the mode can't overflow.
- `patternFill.ts` applies opacity after the color matrix, but `gradFill.ts` applies it before: each matches its batched counterpart (pattern opacity rides `a_post` after the matrix in `patternBatch.ts`; a gradient's rides vertex alpha before it).
- `glyphLayer.ts` area threshold uses the model's column scale and ignores the glyph's turn: that is the same simplification as the CPU `areaGrowth` in `draw/text.ts`, so it is consistent.
- `glyphPaint.ts` decodes `v_cell` for quads that weren't grown: the cell is constant (0,0), so the margin is 0 and `glyphInCell` returns 1.
- `hullCoverage.ts` `${HULL_UNITS / 2}`: `HULL_UNITS` is 16, so this emits the integer 8.

## Files read
packages/renderer/src/shaders/glslSource.ts
packages/renderer/src/shaders/glyphCell.ts
packages/renderer/src/shaders/glyphLayer.ts
packages/renderer/src/shaders/glyphPaint.ts
packages/renderer/src/shaders/gradFill.ts
packages/renderer/src/shaders/hullCoverage.ts
packages/renderer/src/shaders/idOutput.ts
packages/renderer/src/shaders/pathFill.ts
packages/renderer/src/shaders/patternFill.ts
packages/renderer/src/shaders/registerProgram.ts
packages/renderer/src/shaders/straightRgb.ts
packages/renderer/src/shaders/trimmedRibbon.ts

<!-- done: 0 findings, files read: 12 -->
