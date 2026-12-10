# renderer.draw.text: saturation

Repeated blind reviews of the area `renderer.draw.text` (5 files, 1265 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.7%). The next defect should cost about $0.24. `skulkr scour report renderer.draw.text` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       13 |       15.6 |    2.6 |    14.0% |       – |
| claude      | Chao2     |         4 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        10 |       13 |        5.0 |    2.8 |    15.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                                                       | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | ID-only frames skip text-layer cache eviction, retaining obsolete command arrays and GPU buffers until renderer disposal. | packages/renderer/src/draw/textLayer.ts:85,101; packages/renderer/src/WeaselRenderer.ts:280 |     1 |     2 | medium   |
| D2  | Mixed-size text applies the first glyph's area-coverage decision to the entire group.                                     | packages/renderer/src/draw/text.ts:166 (areaGrowth)                                         |     2 |     4 | medium   |
| D3  | Disabling size-based outlines also drops explicit text strokes.                                                           | packages/renderer/src/draw/text.ts:65 (drawText)                                            |     2 |     1 | medium   |
| D4  | A distant first text command can collapse visible text in an instanced layer.                                             | packages/renderer/src/draw/textLayer.ts:184 (TextLayers.build)                              |     2 |     4 | medium   |
| D5  | A text layer can select the non-area shader even when it contains small glyphs.                                           | packages/renderer/src/draw/textLayer.ts:224 (addProbe)                                      |     2 |     3 | medium   |
| D6  | Aligned-stroke triangle cuts can allocate a large grid before checking the cut budget.                                    | packages/renderer/src/draw/triangleCut.ts:237 (gridOver)                                    |     2 |     2 | medium   |
| D7  | A custom shader draw can leave a registered path paint with the wrong color bias.                                         | packages/renderer/src/draw/uniforms.ts:113 (setColorMatrixUniforms)                         |     2 |     1 | medium   |
| D8  | An unrelated large font can disable instancing for an entire text layer.                                                  | packages/renderer/src/draw/textLayer.ts:164 (TextLayers.build)                              |     2 |     1 | low      |
| D9  | Cached text layers retain atlas descriptors that can be recycled.                                                         | packages/renderer/src/draw/textLayer.ts:178 (TextLayers.build)                              |     3 |     3 | medium   |
| D10 | Repeated candidate grid scans can exceed the work bounded by the triangle-cut budget.                                     | packages/renderer/src/draw/triangleCut.ts:161 (candidates)                                  |     3 |     2 | medium   |
| D11 | An intervening custom shader draw can leave a cached paint projection stale.                                              | packages/renderer/src/draw/uniforms.ts:170 (setProjAndModel)                                |     3 |     1 | medium   |
| D12 | A shared custom program can retain the previous command's model matrix.                                                   | packages/renderer/src/draw/uniforms.ts:200 (setProjAndModel)                                |     4 |     2 | medium   |
| D13 | Outlined text ignores per-anchor stroke colors.                                                                           | packages/renderer/src/draw/text.ts:103 (drawTextOutlineGroup)                               |     5 |     1 | medium   |
