# Findings: renderer.shaders_2

## Text layer's area-coverage test measures pixels per atlas unit along the model's axes, ignoring the glyph's own turn
- where: packages/renderer/src/shaders/glyphLayer.ts:77 (glyphLayerVertSrc, area branch)
- scenario: a text layer under a non-uniform `u_model` (e.g. scale 2 in x, 1 in y) holding a glyph turned 90° (`a_pen.z = 0, a_pen.w = 1`). The glyph's u axis lands on screen y, at 1 px per unit, but `pxPerU` uses `length(u_model[0].xy)` (2) and `pxPerV` uses `length(u_model[1].xy)`. Both are swapped, so the `NEEDS_AREA` decision (and whether the quad grows) differs from what `glyphNeedsArea` decides for the same glyph placed by the batch. The header promises the glyph "inks exactly as the batch inks it". The growth amount just below already uses `lr`, the turned linear part; the threshold should measure along `lr * (1,0)` and `lr * (0,1)` the same way. Only non-uniform scale combined with turned glyphs (text on a path, rotated runs) reaches this.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/glyphLayer.ts, packages/renderer/src/gpu/webgpu/wgsl/glyphLayer.ts
- size: line
- cause: scale taken from untransformed model columns
- confidence: likely

## Id output rewrite silently gives up on a color output that does not start its own line
- where: packages/renderer/src/shaders/idOutput.ts:31 (COLOR_OUT / ANY_OUT, withIdOutput)
- scenario: a custom fragment shader written compactly, e.g. `precision highp float; out vec4 o;` on one line, or `uniform float t; out vec4 o;`. `COLOR_OUT` and `ANY_OUT` are anchored at `^[ \t]*` under `m`, so neither matches. `count(COLOR_OUT) !== 1` returns `null`, and the program draws with no ids. Picking misses that shape in an id frame with no warning. The shader is valid GLSL, and the doc on `withIdOutput` describes the shape it accepts as "one vec4 output", not one on its own line. Anchoring on a statement boundary (`(^|;)\s*`) would fix it.
- evidence: read
- severity: low
- size: line
- cause: line-start anchor on a statement-level pattern
- confidence: sure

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
