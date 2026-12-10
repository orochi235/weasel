## Mixed-size text uses the first glyph's area-coverage decision for the whole group
- where: packages/renderer/src/draw/text.ts:166 (areaGrowth)
- scenario: Draw a 36 px heading followed by a 7 px annotation in one text command, using the same atlas face, page and paint and keeping both below the outline threshold. The paint grouping merges the runs without comparing sizes. With an atlas where 7 px needs area coverage and 36 px does not, the annotation gets no area margin and takes the non-area batch path. Drawing the annotation by itself gives it the coverage and margin its size needs. The painted-atlas path also reuses the first glyph's margin.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/textLayer.ts
- size: design
- cause: coverage decision shared across glyphs of different sizes
- confidence: sure

## Disabling size-based outlines also drops explicit text strokes
- where: packages/renderer/src/draw/text.ts:65 (drawText)
- scenario: Render a stroked atlas-backed run whose face has outlines, with textOutlineMinScreenSize set to Infinity. drawText converts Infinity to undefined. glyphOutlineD then returns before its stroke exception, so filled letters lose their stroke and stroke-only letters disappear. A high finite threshold still preserves the stroke, even below that threshold.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintRuns.ts
- size: function
- cause: explicit strokes share the early exit for automatic outline promotion
- confidence: sure

## A distant first text command can collapse visible text in an instanced layer
- where: packages/renderer/src/draw/textLayer.ts:184 (TextLayers.build)
- scenario: Put a label at x=1000000000 first and a normal-size atlas label at x=0 second in the same layer, with the viewport near x=0. The second label's corners are stored as float32 offsets near -1000000000, where adjacent values are 64 units apart. Several glyph quads therefore collapse or jump by tens of pixels before the model applies its translation. Drawing each command normally preserves the visible label's dimensions.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one float32 coordinate origin for widely separated labels
- confidence: sure

## A text layer can select the non-area shader despite containing small glyphs
- where: packages/renderer/src/draw/textLayer.ts:224 (addProbe)
- scenario: Put large and small same-paint runs of one atlas face and page in a text command in a layer, with the large run first. When the 7 px glyphs need area coverage and the 36 px glyphs do not, the shared group contributes only the large glyph's probe. With no other small probe, drawLayer selects the shader with no area path, even though its area variant would decide correctly for each instance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layer shader selection samples only the first quad per group
- confidence: sure

## Aligned-stroke triangle cuts can allocate a large grid before checking the cut budget
- where: packages/renderer/src/draw/triangleCut.ts:237 (gridOver)
- scenario: Import a compound path with thousands of disjoint, thin diagonal strips spanning most of the path's width and height, then give it an inner stroke. The triangles have large axis-aligned boxes even though they occupy little area. Grid construction can add each triangle to thousands of cells before the first budget check, and candidate collection walks those duplicated entries before charging any work. This can stall an interactive render that should take the stencil fallback.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: grid insertion and candidate traversal bypass the work budget
- confidence: sure

## A custom shader draw can leave a registered path paint with the wrong color bias
- where: packages/renderer/src/draw/uniforms.ts:113 (setColorMatrixUniforms)
- scenario: In one frame, draw a path with a registered paint program that consumes u_colorBias, use the same program in a shader command that supplies a red u_colorBias, and draw another path under the original group color matrix. The shader command writes the bias through setUniforms without updating the path uniform cache. The last path's original bias compares equal to the cached value, so it inherits the intervening shader command's red bias.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/customShader.ts, packages/renderer/src/draw/paintBind.ts
- size: function
- cause: per-program uniform cache ignores writes through the custom uniform API
- confidence: sure

## An unrelated large font can disable instancing for a whole text layer
- where: packages/renderer/src/draw/textLayer.ts:164 (TextLayers.build)
- scenario: Put a 64 px atlas-only heading and a 12 px regular-font caption in the same text command, using an outlined face only for the caption. At 1× with the default threshold, drawText uses atlases for both, while the caption's group makes TextLayers.build record the heading's size as an outline candidate. Every camera frame then draws the entire layer text by text, even if it also contains thousands of other atlas-only labels.
- evidence: read
- severity: low
- fix: packages/text/src/layout/paintGroups.ts
- size: design
- cause: maximum font size taken from all runs of a command
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/vertexColors.ts
<!-- done: 7 findings, files read: 5 -->
