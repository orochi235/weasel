## Text layer decides area coverage from the model's x/y columns, ignoring the glyph's own turn and oblique
- where: packages/renderer/src/shaders/glyphLayer.ts:84 (glyphLayerVertSrc, area branch)
- scenario: a text layer under a non-uniform `u_model` scale (e.g. sx = 4, sy = 1) holding a glyph turned 90° (text on a vertical path, `a_pen.zw` = (0, 1)). The glyph's u axis lies along screen y, so its real pixels per u come from sy, but `pxPerU` uses `length(u_model[0].xy)` (sx) and `pxPerV` uses sy. The per-axis estimate is swapped, so the `NEEDS_AREA` test can skip growth for a glyph small enough to need area coverage, or grow one that doesn't. The growth just below already uses the turned linear part `lr`; the decision should read the same edges (`length(top) / abs(uvSize.x)`, `length(side) / abs(uvSize.y)`, times `u_devicePx`).
- evidence: read
- severity: low
- size: function
- cause: threshold uses unturned model columns
- confidence: likely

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

<!-- done: 1 findings, files read: 12 -->
