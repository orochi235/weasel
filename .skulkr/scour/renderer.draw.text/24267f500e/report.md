# renderer.draw.text: saturation

Repeated blind reviews of the area `renderer.draw.text` (6 files, 1265 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.53, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.53. `skulkr ledger report renderer.draw.text` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.37 |    $0.05 |     2.1 |
|   3 | codex  |        8 |   3 |       11 |   7 |   4 |       15.1 |    4.1 |    29.7% | $0.40 |    $0.07 |     2.5 |
|   4 | codex  |        5 |   1 |       12 |   6 |   4 |       15.4 |    3.4 |    20.8% | $0.31 |    $0.09 |     1.8 |
|   5 | codex  |        7 |   1 |       13 |   5 |   4 |       15.5 |    2.5 |    13.2% | $0.36 |    $0.11 |     1.9 |
|   6 | codex  |        6 |   6 |       19 |  11 |   4 |       31.6 |   12.6 |    29.1% | $0.51 |    $0.10 |     2.4 |
|   7 | codex  |        4 |   1 |       20 |   9 |   7 |       25.0 |    5.0 |    19.3% | $0.49 |    $0.12 |     1.9 |
|   8 | codex  |        5 |   2 |       22 |   8 |   9 |       25.1 |    3.1 |    14.1% | $0.52 |    $0.13 |     2.2 |
|   9 | codex  |        5 |   0 |       22 |   8 |   5 |       27.7 |    5.7 |    14.4% | $0.50 |    $0.16 |     2.2 |
|  10 | codex  |        2 |   2 |       24 |  10 |   5 |       33.0 |    9.0 |    18.0% | $0.75 |    $0.18 |     3.9 |
|  11 | codex  |        6 |   5 |       29 |  14 |   6 |       43.8 |   14.8 |    23.0% | $0.91 |    $0.18 |     4.9 |
|  12 | codex  |        6 |   3 |       32 |  15 |   7 |       46.7 |   14.7 |    22.3% | $0.94 |    $0.19 |     4.6 |
|  13 | codex  |        4 |   1 |       33 |  13 |  10 |       40.8 |    7.8 |    17.5% | $0.96 |    $0.21 |     4.7 |
|  14 | codex  |        6 |   1 |       34 |  13 |   8 |       43.8 |    9.8 |    16.5% | $0.88 |    $0.23 |     4.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       15.3 |    3.3 |    16.0% |       – |
| all sources | Chao2     |        19 |       34 |       14.0 |   10.0 |    16.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                                                                                           | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | ID-only frames skip text-layer cache eviction, retaining obsolete command arrays and GPU buffers until renderer disposal. | packages/renderer/src/draw/textLayer.ts:85,101; packages/renderer/src/WeaselRenderer.ts:280                                     |     1 |     2 | medium   |
| D2  | Mixed-size text applies the first glyph's area-coverage decision to the entire group.                                     | packages/renderer/src/draw/text.ts:166 (areaGrowth)                                                                             |     2 |     4 | medium   |
| D3  | Disabling size-based outlines also drops explicit text strokes.                                                           | packages/renderer/src/draw/text.ts:65 (drawText)                                                                                |     2 |     1 | medium   |
| D4  | A distant first text command can collapse visible text in an instanced layer.                                             | packages/renderer/src/draw/textLayer.ts:184 (TextLayers.build)                                                                  |     2 |     4 | medium   |
| D5  | A text layer can select the non-area shader even when it contains small glyphs.                                           | packages/renderer/src/draw/textLayer.ts:224 (addProbe)                                                                          |     2 |     3 | medium   |
| D6  | Aligned-stroke triangle cuts can allocate a large grid before checking the cut budget.                                    | packages/renderer/src/draw/triangleCut.ts:237 (gridOver)                                                                        |     2 |     2 | medium   |
| D7  | A custom shader draw can leave a registered path paint with the wrong color bias.                                         | packages/renderer/src/draw/uniforms.ts:113 (setColorMatrixUniforms)                                                             |     2 |     1 | medium   |
| D8  | An unrelated large font can disable instancing for an entire text layer.                                                  | packages/renderer/src/draw/textLayer.ts:164 (TextLayers.build)                                                                  |     2 |     1 | low      |
| D9  | Cached text layers retain atlas descriptors that can be recycled.                                                         | packages/renderer/src/draw/textLayer.ts:178 (TextLayers.build)                                                                  |     3 |     3 | medium   |
| D10 | Repeated candidate grid scans can exceed the work bounded by the triangle-cut budget.                                     | packages/renderer/src/draw/triangleCut.ts:161 (candidates)                                                                      |     3 |     2 | medium   |
| D11 | An intervening custom shader draw can leave a cached paint projection stale.                                              | packages/renderer/src/draw/uniforms.ts:170 (setProjAndModel)                                                                    |     3 |     1 | medium   |
| D12 | A shared custom program can retain the previous command's model matrix.                                                   | packages/renderer/src/draw/uniforms.ts:200 (setProjAndModel)                                                                    |     4 |     2 | medium   |
| D13 | Outlined text ignores per-anchor stroke colors.                                                                           | packages/renderer/src/draw/text.ts:103 (drawTextOutlineGroup)                                                                   |     5 |     1 | medium   |
| D14 | Triangle cutting can traverse millions of grid cells in candidate scans without charging any work to the cut budget.      | packages/renderer/src/draw/triangleCut.ts:169 (candidates)                                                                      |     6 |     3 | low      |
| D15 | Picking (ID-only) frames alone retain every text layer ever uploaded.                                                     | packages/renderer/src/draw/textLayer.ts:126 (endIdFrame)                                                                        |     6 |     3 | medium   |
| D16 | A zoomed text layer loses glyph placement precision far from the first line.                                              | packages/renderer/src/draw/textLayer.ts:309 (InstanceWriter.group)                                                              |     6 |     2 | medium   |
| D17 | A colored aligned glyph stroke clips against neighboring glyphs.                                                          | packages/renderer/src/draw/text.ts:124 (drawAlignedGlyphStroke)                                                                 |     6 |     3 | medium   |
| D18 | Text strokes accept per-anchor colors but give no way to match them to varying glyph topology.                            | packages/renderer/src/draw/text.ts:103 (drawTextOutlineGroup)                                                                   |     6 |     4 | medium   |
| D19 | Wide custom-painted atlas text samples the scratch texture beyond the painted area.                                       | packages/renderer/src/draw/text.ts:313 (drawPaintedGlyphs)                                                                      |     6 |     3 | low      |
| D20 | Outer triangle cuts can exhaust memory despite their work budget.                                                         | packages/renderer/src/draw/triangleCut.ts:54 (cutToTriangles)                                                                   |     7 |     1 | low      |
| D21 | Rebuilding a text layer during an ID frame loses the record that it belongs to the last color frame                       | packages/renderer/src/draw/textLayer.ts:103 (TextLayers.layerFor)                                                               |     8 |     1 | low      |
| D22 | Fill preprocessing for triangle cuts is not charged to the cut work limit                                                 | packages/renderer/src/draw/triangleCut.ts:167 (candidates)                                                                      |     8 |     1 | low      |
| D23 | An earlier glyph's stroke paints over the next glyph's fill                                                               | packages/renderer/src/draw/text.ts:90 (drawTextOutlineGroup)                                                                    |    10 |     1 | medium   |
| D24 | Text strokes accept contour markers that the renderer discards                                                            | packages/renderer/src/draw/text.ts:100 (drawTextOutlineGroup)                                                                   |    10 |     4 | low      |
| D25 | A missing vertex color turns a gradient or pattern stroke white                                                           | packages/renderer/src/draw/vertexColors.ts:133 (vertexColorBase)                                                                |    11 |     2 | medium   |
| D26 | An outline registration that cannot supply a glyph disables text instancing                                               | packages/renderer/src/draw/textLayer.ts:265 (outlineSizeOf)                                                                     |    11 |     1 | medium   |
| D27 | A zero-width text stroke disables instancing for the entire layer                                                         | packages/renderer/src/draw/textLayer.ts:196 (TextLayers.build)                                                                  |    11 |     2 | low      |
| D28 | One text span can exceed WebGPU's buffer limit                                                                            | packages/renderer/src/draw/textLayer.ts:247 (TextLayers.upload)                                                                 |    11 |     2 | low      |
| D29 | Glyph growth scratch retains the last text buffers after disposal                                                         | packages/renderer/src/draw/text.ts:193 (textGrowth and paintedGrowth)                                                           |    11 |     1 | low      |
| D30 | A failed text-layer upload strands instance buffers and completed spans                                                   | packages/renderer/src/draw/textLayer.ts:191 (TextLayers.build), packages/renderer/src/draw/textLayer.ts:249 (TextLayers.upload) |    12 |     3 | low      |
| D31 | A tile bake changes which text layers survive frame eviction                                                              | packages/renderer/src/draw/textLayer.ts:109 (TextLayers.layerFor)                                                               |    12 |     3 | low      |
| D32 | A failed vertex-color geometry upload strands its color buffer                                                            | packages/renderer/src/draw/vertexColors.ts:73 (withVertexColors)                                                                |    12 |     3 | low      |
| D33 | The triangle cut can expose seams inside an aligned stroke                                                                | packages/renderer/src/draw/triangleCut.ts:69 (keepInside)                                                                       |    13 |     1 | low      |
| D34 | Adding anchor colors makes an outer-aligned stroke disappear on a glyph with no fill area                                 | packages/renderer/src/draw/text.ts:130 (drawAlignedGlyphStroke)                                                                 |    14 |     1 | low      |
