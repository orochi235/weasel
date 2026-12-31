## A missing vertex color turns a gradient or pattern stroke white
- where: packages/renderer/src/draw/vertexColors.ts:133 (vertexColorBase)
- scenario: Give an outlined word a linear-gradient stroke and provide RGBA entries for the first few anchors of a glyph. Stroke documents that missing entries use the plain stroke paint, including when a text glyph has more anchors than the array. The missing anchors expand to white and the gradient is reduced to a white base, so the uncolored portion of the stroke loses the gradient entirely.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/pathPaint.ts, packages/renderer/src/draw/clippedTrim.ts, packages/renderer/src/shaders/pathFill.ts, packages/renderer/src/draw/batch.ts
- size: design
- cause: non-solid base paint reduced to white before missing colors can fall back to it
- confidence: sure

## An outline registration that cannot supply a glyph disables text instancing
- where: packages/renderer/src/draw/textLayer.ts:265 (outlineSizeOf)
- scenario: Draw an immutable layer of atlas text at 56 CSS px in a face with a failed outline load. hasFontOutlines remains true for the registered variant, so drawLayer falls back on every frame. drawText asks glyphOutline for each glyph, gets null, and draws the same atlas glyphs the layer already uploaded. The layer never uses its instances even though its visible glyphs stay on the atlas.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintRuns.ts
- size: function
- cause: outline eligibility uses registration presence instead of drawable outlines
- confidence: sure

## A zero-width text stroke disables instancing for the entire layer
- where: packages/renderer/src/draw/textLayer.ts:196 (TextLayers.build)
- scenario: Draw a code view as one text layer with a solid fill and retain a stroke object with width 0 when a style control turns the stroke off. A single such run makes the layer permanently use individual text draws. The paint pipeline treats zero-width strokes as ink-free, and the glyph instances can carry the resulting fill.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: stroke presence used in place of the stroke ink predicate
- confidence: sure

## One text span can exceed WebGPU's buffer limit
- where: packages/renderer/src/draw/textLayer.ts:247 (TextLayers.upload)
- scenario: Put four million same-font glyphs from a log in one text layer on a WebGPU device with a 256 MiB maxBufferSize. With the text positions inside SPAN_REACH and the same atlas throughout, the layer uploads one 320 MB vertex buffer. WebGPU rejects it and the text does not draw. The layer can split the same glyphs into bounded draws.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: span boundaries account for atlas slots and coordinate reach only
- confidence: sure

## Text accepts stroke markers that the live renderer drops
- where: packages/renderer/src/draw/text.ts:100 (drawTextOutlineGroup)
- scenario: Give a text run a painted stroke with markerMid set to the built-in dot. ResolvedRun.stroke accepts the marker and the text-to-path paint path retains marker fields, but live text draws only the outline ribbon, whose builder explicitly clears every marker. The same option survives conversion to paths and disappears in live text. If glyph strokes intentionally exclude markers, the text stroke type should say so.
- evidence: read
- severity: low
- fix: packages/text/src/runs/resolveRuns.ts, packages/text/src/glyphOutlines.ts, packages/renderer/src/cache/outlineStrokeMeshCache.ts
- size: design
- cause: text stroke type retains path-only marker fields
- confidence: sure

## Glyph growth scratch retains the last text buffers after disposal
- where: packages/renderer/src/draw/text.ts:193 (textGrowth and paintedGrowth)
- scenario: Open a view that draws a large atlas paragraph, then dispose it and drop the document. The module-level QuadGrowth still holds the paragraph's quad array from begin. Plain and painted text each leave their last array reachable, even when the app never draws that kind of text again.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/glyphArea.ts
- size: function
- cause: shared scratch keeps its input array beyond the draw
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/uploadTexture.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 6 findings, files read: 6 -->
