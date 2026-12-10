# Findings: renderer.shaders_2

## Pattern fill applies `u_opacity` after the color matrix, where gradient and batch fills apply it before
- where: packages/renderer/src/shaders/patternFill.ts:46 (PATTERN_PAINT_GLSL `shadePaint`)
- scenario: a `texture` (pattern) fill with `opacity: 0.5`, drawn under a color matrix whose alpha row has a bias or mixes in rgb (for example a filter adding `+0.5` to alpha). The pattern program computes `alpha = clamp(M·(rgb, a) + b).a * opacity`, which is `(a + 0.5) * 0.5`. `gradFill.ts:65` folds opacity into alpha *before* the matrix (`rampColor.a * u_opacity`), and its comment says this is required to agree with the batch program, where an image's opacity rides `v_vertexColor` into `src` before `u_colorMatrix` (`batchFill.ts:311-312`). Under that order the result would be `clamp(a * 0.5 + 0.5)`. So a faded pattern under such a filter gets a different alpha from a faded gradient or a batched image under the same filter, and also from a pattern drawn through the batch path (`draw/patternBatch.ts`, which takes `under.alpha`/tint through the batch's pre-matrix order). The glyph pattern program (`GLYPH_PATTERN_FRAG_SRC`) inherits the same order. The WGSL twin (`gpu/webgpu/wgsl/patternFill.ts:12`) matches the GLSL, so both backends share the inconsistency.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/patternFill.ts, packages/renderer/src/gpu/webgpu/wgsl/patternFill.ts
- size: line
- cause: opacity order chosen two ways (pre-matrix in gradient and batch, post-matrix in pattern)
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
