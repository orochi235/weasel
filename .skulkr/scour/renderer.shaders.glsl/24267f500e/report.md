# renderer.shaders.glsl: saturation

Repeated blind reviews of the area `renderer.shaders.glsl` (12 files, 914 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.55. `skulkr scour report renderer.shaders.glsl` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.13 |    $1.13 |     2.6 |
|   2 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.74 |    $1.87 |     2.2 |
|   3 | claude |        2 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.74 |    $1.31 |     1.9 |
|   4 | claude |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    37.5% | $0.94 |    $1.18 |     2.4 |
|   5 | claude |        0 |   0 |        3 |   2 |   1 |        3.4 |    0.4 |    40.0% | $1.36 |    $1.64 |     3.4 |
|   6 | claude |        1 |   1 |        4 |   3 |   1 |        5.3 |    1.3 |    52.9% | $0.81 |    $1.43 |     1.9 |
|   7 | claude |        2 |   0 |        4 |   2 |   1 |        4.4 |    0.4 |    24.5% | $0.77 |    $1.62 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude      | Chao2     |         7 |        4 |        4.4 |    0.4 |    24.5% |       – |
| all sources | Chao2     |         8 |        6 |        7.0 |    2.6 |    41.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                | where                                                                               | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | ID injection's collision check omits weasel_main, so a shader already defining that helper gets a duplicate definition and fails to compile                           | packages/renderer/src/shaders/idOutput.ts:58                                        |     – |      0 | medium   |
| D2  | pickId 0 passes validation and is written with opaque alpha, overwriting an earlier positive ID with the no-claim value                                               | packages/renderer/src/shaders/idOutput.ts:74                                        |     – |      0 | medium   |
| D3  | Text layer decides area coverage from the model's x/y columns, ignoring the glyph's own turn and oblique                                                              | packages/renderer/src/shaders/glyphLayer.ts:84 (glyphLayerVertSrc, area branch)     |     1 |      3 | low      |
| D4  | Id output rewrite silently does nothing when the color output declaration does not start its own line                                                                 | packages/renderer/src/shaders/idOutput.ts:31 (COLOR_OUT / ANY_OUT, withIdOutput)    |     3 |      1 | low      |
| D5  | ANY_OUT matches a function's `out` parameter written on its own line, so withIdOutput counts a second output and skips the rewrite, leaving the shader writing no ids | packages/renderer/src/shaders/idOutput.ts:31 (ANY_OUT, used by withIdOutput at :46) |     4 |      2 | medium   |
| D6  | Pattern fill applies u_opacity after the color matrix, while gradient and batch fills apply it before, so pattern opacity comes out inconsistent with the other fills | packages/renderer/src/shaders/patternFill.ts:46 (PATTERN_PAINT_GLSL shadePaint)     |     6 |      1 | low      |
