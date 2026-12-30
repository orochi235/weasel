# renderer.draw.paint: saturation

Repeated blind reviews of the area `renderer.draw.paint` (10 files, 1260 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.51, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.51. `skulkr ledger report renderer.draw.paint` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.48 |    $0.10 |     2.2 |
|   3 | codex  |        7 |   2 |        8 |   3 |   5 |        8.6 |    0.6 |     8.7% | $0.47 |    $0.14 |     2.3 |
|   4 | codex  |        5 |   0 |        8 |   2 |   2 |        8.8 |    0.8 |     6.7% | $0.34 |    $0.18 |     1.4 |
|   5 | codex  |        5 |   1 |        9 |   3 |   1 |       10.2 |    1.2 |    10.7% | $0.48 |    $0.21 |     2.2 |
|   6 | codex  |        4 |   4 |       13 |   7 |   1 |       21.8 |    8.8 |    23.6% | $0.69 |    $0.20 |     3.8 |
|   7 | codex  |        5 |   4 |       17 |  10 |   2 |       38.4 |   21.4 |    28.4% | $0.70 |    $0.19 |     4.0 |
|   8 | codex  |        3 |   2 |       19 |  11 |   3 |       36.6 |   17.6 |    28.3% | $0.97 |    $0.22 |     5.1 |
|   9 | codex  |        4 |   3 |       22 |  14 |   2 |       65.6 |   43.6 |    33.8% | $0.77 |    $0.23 |     3.9 |
|  10 | codex  |        4 |   3 |       25 |  17 |   1 |       86.2 |   61.2 |    38.1% | $0.66 |    $0.23 |     3.4 |
|  11 | codex  |        3 |   1 |       26 |  17 |   2 |       91.7 |   65.7 |    35.3% | $0.84 |    $0.25 |     4.1 |
|  12 | codex  |        5 |   0 |       26 |  14 |   5 |       44.0 |   18.0 |    25.3% | $0.78 |    $0.28 |     3.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       17 |       30.0 |   13.0 |    35.0% |       – |
| all sources | Chao2     |        17 |       28 |       12.0 |   24.1 |    28.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                               | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | Renderer disposal never deletes the cached quad VAOs (no deleteGeometry call), leaking them on a context that outlives the renderer                      | packages/renderer/src/draw/quad.ts:23                               |     – |     0 | low      |
| D2  | A retained group nested in an effects buffer inside another retained group's tile reuses the scratch buffer that tile is still drawing into              | packages/renderer/src/draw/retained.ts:61 (drawRetainedGroup)       |     – |     0 | medium   |
| D3  | Renderer disposal deletes the quad's vertex and index buffers but never the cached quad geometry (vertex arrays), leaking them on a shared WebGL context | packages/renderer/src/draw/quad.ts:25                               |     1 |     1 | low      |
| D4  | An image source rect that extends out of bounds but covers the full image understates minification, so the wrong sampling level is chosen                | packages/renderer/src/draw/image.ts:46 (drawImage)                  |     2 |     2 | low      |
| D5  | A retained runtime bitmap pattern keeps showing pixels after its bitmap is closed                                                                        | packages/renderer/src/draw/patternBatch.ts:99 (stagePattern)        |     2 |     4 | medium   |
| D6  | A closed runtime bitmap can reach a pattern texture upload                                                                                               | packages/renderer/src/draw/patternBatch.ts:99 (stagePattern)        |     2 |     4 | medium   |
| D7  | Retained path fills can restart a registered paint's screen pattern at each tile                                                                         | packages/renderer/src/draw/retained.ts:62 (drawRetainedGroup)       |     2 |     4 | medium   |
| D8  | Atlas glyphs shift the phase of a registered paint that reads fragment coordinates                                                                       | packages/renderer/src/draw/scratchPass.ts:68 (renderPaintToScratch) |     2 |     4 | medium   |
| D9  | Pattern raster size uses the horizontal pixel ratio for both axes                                                                                        | packages/renderer/src/draw/patternBatch.ts:81 (noteTileDrawnAt)     |     3 |     3 | low      |
| D10 | Automatic mipmap detection misses minification under shear                                                                                               | packages/renderer/src/draw/image.ts:24 (minifiedLimits)             |     3 |     1 | low      |
| D11 | Registered image textures can stay stale inside retained groups after an image reload                                                                    | packages/renderer/src/draw/retained.ts:94 (drawRetainedGroup)       |     5 |     1 | medium   |
| D12 | A rotated minified image can lose mipmap filtering in auto mode                                                                                          | packages/renderer/src/draw/image.ts:29 (isMinified)                 |     6 |     1 | low      |
| D13 | A registered paint can sample the wrong ramp when it binds two ramps                                                                                     | packages/renderer/src/draw/paintBind.ts:45 (paintBindContext)       |     6 |     4 | medium   |
| D14 | Retained image draws lose the bitmap's measured display size on cache hits                                                                               | packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)      |     6 |     5 | medium   |
| D15 | Reusing a retained pattern stops requesting the raster size its tile needs                                                                               | packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)      |     6 |     1 | medium   |
| D16 | A reloading image pattern repeats its old picture once per paint unit                                                                                    | packages/renderer/src/draw/patternBatch.ts:67 (tileExtent)          |     7 |     1 | medium   |
| D17 | A custom paint's vertex transform disagrees with the even-odd fill mask                                                                                  | packages/renderer/src/draw/pathPaint.ts:117 (drawPathFillStencil)   |     7 |     1 | medium   |
| D18 | Retaining a full-buffer effect can suppress its entire output                                                                                            | packages/renderer/src/draw/retained.ts:107 (drawRetainedGroup)      |     7 |     1 | medium   |
| D19 | A custom paint's vertex stage can leave strips of glyph paint transparent                                                                                | packages/renderer/src/draw/scratchPass.ts:112 (renderPaintTile)     |     7 |     1 | medium   |
| D20 | Retained rendering misplaces whole-module WebGPU shaders                                                                                                 | packages/renderer/src/draw/retained.ts:63 (drawRetainedGroup)       |     8 |     1 | medium   |
| D21 | Nonuniform scaling can suppress a sharper emoji bake on the enlarged axis                                                                                | packages/renderer/src/draw/modelScale.ts:12 (modelScale)            |     8 |     2 | low      |
| D22 | Retaining a group replays its enclosing clip at different coordinates                                                                                    | packages/renderer/src/draw/retained.ts:72 (drawRetainedGroup)       |     9 |     2 | low      |
| D23 | Corner expansion moves anchor-based stroke trims                                                                                                         | packages/renderer/src/draw/pathPaint.ts:36 (drawPath)               |     9 |     2 | medium   |
| D24 | A raw fragment-coordinate paint drops glyphs beyond the scratch texture limit                                                                            | packages/renderer/src/draw/scratchPass.ts:140 (scratchPlacement)    |     9 |     1 | low      |
| D25 | A retained thumbnail keeps an oversized SVG raster floor active                                                                                          | packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)      |    10 |     1 | medium   |
| D26 | A gradient stroke turns white where an anchor has no vertex color                                                                                        | packages/renderer/src/draw/pathPaint.ts:203 (drawStrokeRibbon)      |    10 |     1 | medium   |
| D27 | A small SVG pattern registers as an unbounded draw for raster retention                                                                                  | packages/renderer/src/draw/patternBatch.ts:113 (stagePattern)       |    10 |     2 | medium   |
| D28 | Retained tiling changes the window uniforms seen by a group's effects                                                                                    | packages/renderer/src/draw/retained.ts:171 (drawInto)               |    11 |     1 | medium   |
