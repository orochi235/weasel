# core.barrel: saturation

Repeated blind reviews of the area `core.barrel` (15 files, 1981 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.61, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.61. `skulkr ledger report core.barrel` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.15 |        – |     0.1 |
|   2 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.20 |        – |     0.1 |
|   3 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.20 |        – |     0.1 |
|   4 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.20 |        – |     0.2 |
|   5 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.20 |        – |     0.1 |
|   6 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.13 |        – |     0.2 |
|   7 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.14 |        – |     0.1 |
|   8 | codex  |        2 |   2 |        2 |   2 |   0 |        2.9 |    0.9 |    77.8% | $0.23 |    $0.73 |     1.2 |
|   9 | codex  |        2 |   2 |        4 |   4 |   0 |        9.3 |    5.3 |    92.3% | $0.38 |    $0.46 |     1.3 |
|  10 | codex  |        3 |   3 |        7 |   7 |   0 |       25.9 |   18.9 |    96.4% | $0.41 |    $0.32 |     1.4 |
|  11 | codex  |        3 |   0 |        7 |   4 |   3 |        9.4 |    2.4 |    34.8% | $0.42 |    $0.38 |     1.4 |
|  12 | codex  |        4 |   3 |       10 |   6 |   4 |       14.1 |    4.1 |    38.2% | $0.38 |    $0.30 |     1.4 |
|  13 | codex  |        3 |   3 |       13 |   9 |   4 |       22.3 |    9.3 |    49.3% | $0.46 |    $0.27 |     1.8 |
|  14 | codex  |        3 |   1 |       14 |   9 |   4 |       23.4 |    9.4 |    42.1% | $0.40 |    $0.28 |     1.3 |
|  15 | codex  |        4 |   1 |       15 |   9 |   4 |       24.5 |    9.5 |    35.3% | $0.38 |    $0.28 |     1.2 |
|  16 | codex  |        1 |   0 |       15 |   8 |   5 |       21.0 |    6.0 |    29.5% | $0.43 |    $0.31 |     1.8 |
|  17 | codex  |        0 |   0 |       15 |   8 |   5 |       21.0 |    6.0 |    29.7% | $0.44 |    $0.34 |     2.4 |
|  18 | codex  |        1 |   1 |       16 |   9 |   5 |       23.6 |    7.7 |    32.5% | $0.63 |    $0.36 |     3.3 |
|  19 | codex  |        4 |   4 |       20 |  13 |   5 |       36.0 |   16.0 |    41.6% | $1.03 |    $0.34 |     5.2 |
|  20 | codex  |        0 |   0 |       20 |  13 |   5 |       36.1 |   16.1 |    41.6% | $0.26 |    $0.35 |     1.5 |
|  21 | codex  |        1 |   1 |       21 |  14 |   5 |       39.7 |   18.7 |    43.6% | $0.70 |    $0.37 |     2.7 |
|  22 | codex  |        0 |   0 |       21 |  14 |   5 |       39.7 |   18.7 |    43.7% | $0.40 |    $0.39 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        22 |       21 |       22.0 |   18.7 |    43.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                     | where                                                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The font outline exports describe a size gate and browser requirement that do not apply to outline-only faces              | packages/core/src/barrel/renderer.ts:86 (registerFontOutlines and enableLocalFontOutlines) |     8 |     3 | low      |
| D2  | The canvas font exports promise baked atlas precedence for variants that use canvas glyphs                                 | packages/core/src/barrel/renderer.ts:73 (registerCanvasFont)                               |     8 |     4 | low      |
| D3  | The documented sameView comparison is missing from the core entry                                                          | packages/core/src/barrel/viewport.ts:28 (view exports)                                     |     9 |     1 | low      |
| D4  | The documented worldPerPxOf conversion is missing from the core entry                                                      | packages/core/src/barrel/viewport.ts:78 (viewportWorldRect export)                         |     9 |     1 | low      |
| D5  | The font-family guidance can select a different face for DOM text and canvas text                                          | packages/core/src/barrel/renderer.ts:82 (cssFamilyName)                                    |    10 |     2 | low      |
| D6  | Ingestion configuration alone leaves external arrivals unrouted                                                            | packages/core/src/barrel/canvas.ts:169 (registerContentHandler)                            |    10 |     1 | low      |
| D7  | Detached view documentation omits the pointer input mode                                                                   | packages/core/src/barrel/viewport.ts:124 (SceneViewCanvas)                                 |    10 |     2 | low      |
| D8  | The worker-view example supplies a boolean where a worker factory is required                                              | packages/core/src/barrel/viewport.ts:128 (SceneViewCanvas)                                 |    12 |     2 | low      |
| D9  | The local-font documentation implies a call can safely fall back on unsupported browsers                                   | packages/core/src/barrel/renderer.ts:93 (enableLocalFontOutlines)                          |    12 |     2 | low      |
| D10 | The overlay export describes a screen-space brush radius as world geometry                                                 | packages/core/src/barrel/canvas.ts:152 (resolveOverlays)                                   |    12 |     1 | low      |
| D11 | Following the world-layer wrapper guidance applies the camera twice                                                        | packages/core/src/barrel/renderer.ts:46 (viewToMat3)                                       |    13 |     2 | medium   |
| D12 | The outline fallback guidance promises SDF rendering for strokes                                                           | packages/core/src/barrel/renderer.ts:86 (registerFontOutlines)                             |    13 |     1 | low      |
| D13 | The detached scene-view guidance describes a GL context for WebGPU views                                                   | packages/core/src/barrel/viewport.ts:124 (SceneViewCanvas)                                 |    13 |     1 | low      |
| D14 | The root barrel imports font exports from a dependency the package does not declare                                        | packages/core/src/barrel/renderer.ts:69 (registerFont)                                     |    14 |     1 | medium   |
| D15 | The commit adapter export describes an adapter factory as an op applier                                                    | packages/core/src/barrel/routing.ts:90 (defaultCommitAdapter)                              |    15 |     1 | low      |
| D16 | Core's tile configuration exports omit the public TileBox type                                                             | packages/core/src/barrel/canvas.ts:193 (TileDamage and TileOptions exports)                |    18 |     1 | low      |
| D17 | The core cursor exports omit the types for forwarding sizing and glyph options                                             | packages/core/src/barrel/renderer.ts:112 (cursorFor, CursorGlyphSpec)                      |    19 |     1 | low      |
| D18 | The core outline-font registration export omits its documented options type                                                | packages/core/src/barrel/renderer.ts:82 (registerFontOutlines)                             |    19 |     1 | low      |
| D19 | A tree-shaken registry-only import can lose the built-in node painters                                                     | packages/core/src/barrel/canvas.ts:57 (createNodeShapes, defaultNodeShapes, nodeShapesOf)  |    19 |     1 | medium   |
| D20 | A minimal core import can lose boolean operands' outlines and clips                                                        | packages/core/src/barrel/scene.ts:114 (booleanOfChildren)                                  |    19 |     1 | medium   |
| D21 | The path barrel does not export the opcode type needed to use pathCommandCoordCount's guaranteed coordinate-count overload | packages/core/src/barrel/paths.ts:15 (pathCommandCoordCount)                               |    21 |     1 | low      |
