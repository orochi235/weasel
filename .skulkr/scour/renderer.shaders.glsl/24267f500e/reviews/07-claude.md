## Text layer judges area coverage from u_model's axis scale, ignoring the glyph's own turn
- where: packages/renderer/src/shaders/glyphLayer.ts:83 (glyphLayerVertSrc, area branch)
- scenario: a text layer under a non-uniform transform (a stretched view, sx=3, sy=1) holding a glyph turned 90° (text on a path or a rotated label). `pxPerU` takes `length(u_model[0].xy)` (3) as the screen scale along the glyph's u axis, but the turned glyph's u axis runs along layer y, where the scale is 1. Field-per-pixel comes out a third of its true value, the `> NEEDS_AREA` test fails, and the quad is neither grown nor given area cells, so small turned glyphs lose ink and weight where the same glyph unturned gets area coverage. The scale along each glyph axis is `length(lr * (1,0))` and `length(lr * (0,1))`; the shader already builds `lr` a few lines below.
- evidence: read
- severity: low
- size: function
- cause: axis scale taken before the per-glyph turn
- confidence: likely

## withIdOutput rejects a frag whose helper has an `out` parameter on its own line
- where: packages/renderer/src/shaders/idOutput.ts:34 (ANY_OUT), :50 (withIdOutput)
- scenario: a custom fragment shader declares a helper with one parameter per line, `void shade(\n  in vec2 p,\n  out vec4 c\n) {...}`. ANY_OUT is `^[ \t]*...out\s+` per line under `m`, so it matches the `  out vec4 c` parameter line as a global output. That brings `count(ANY_OUT, frag)` to 2, and `withIdOutput` returns null. The program then writes no ids, so its paint never claims pixels in `renderIds` picking. Expected: only global-scope declarations count, which means requiring a terminating `;` (as COLOR_OUT does) or skipping text inside parentheses.
- evidence: read
- severity: low
- size: line
- cause: output regex matches function parameters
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

<!-- done: 2 findings, files read: 12 -->
