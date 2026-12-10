# Findings: renderer.shaders_2

No defects I would defend to a fixer. I checked the following against their callers and peers and found them consistent:

- glyphLayer area growth against `placeGlyph`/`areaGrowth`
- the glyph-paint packed slot (`drawPaintedGlyphs` stages slot 1 with no matrix or hull bits, so the missing `% PAINT_MODES` is safe)
- the conic angle convention against `conicRampUV`
- pattern opacity after the matrix against `patternBatch`
- linear `u_gradDir` normalization in `bindGradient`
- `idOfTexel` treating id 0 as nothing (pickId 0 is documented as claiming for nothing in the changelog)
- blend states (only premultiplied or unblended)
- the custom-prelude varyings that `registerProgram`'s doc names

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
