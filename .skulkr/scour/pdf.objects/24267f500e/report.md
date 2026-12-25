# pdf.objects: saturation

Repeated blind reviews of the area `pdf.objects` (8 files, 923 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report pdf.objects` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.41 |    $0.06 |     1.8 |
|   3 | codex  |        8 |   2 |       11 |   5 |   6 |       12.4 |    1.4 |    13.4% | $0.44 |    $0.09 |     2.1 |
|   4 | codex  |        8 |   3 |       14 |   7 |   3 |       20.1 |    6.1 |    21.8% | $0.44 |    $0.10 |     1.9 |
|   5 | codex  |        6 |   0 |       14 |   6 |   2 |       21.2 |    7.2 |    16.6% | $0.37 |    $0.13 |     1.6 |
|   6 | codex  |        7 |   1 |       15 |   6 |   2 |       22.5 |    7.5 |    13.9% | $0.42 |    $0.15 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       16 |       26.5 |   10.5 |    16.4% |       – |
| all sources | Chao2     |         7 |       16 |        6.0 |   10.5 |    16.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                           | where                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------|------:|------:|----------|
| D1  | PDF image crops with out-of-bounds source rectangles leave that part of the destination blank instead of clamping to edge texels | packages/pdf/src/images.ts:157                    |     – |     0 | medium   |
| D2  | PDF image crops that extend past the source image leave blank strips in the destination where the scene repeats edge pixels      | packages/pdf/src/images.ts:139                    |     1 |     1 | low      |
| D3  | Isolated groups apply color transforms to individual children instead of to the composited group                                 | packages/pdf/src/groupOps.ts:149 (isolatedGroup)  |     2 |     5 | medium   |
| D4  | Shader rasters lose their enclosing transform                                                                                    | packages/pdf/src/groupOps.ts:81 (writeShader)     |     2 |     3 | medium   |
| D5  | Shader raster bounds crop custom vertex output                                                                                   | packages/pdf/src/groupOps.ts:76 (writeShader)     |     2 |     4 | medium   |
| D6  | A later composite raster can bring back a raster command that had failed                                                         | packages/pdf/src/groupOps.ts:57 (drawRaster)      |     2 |     1 | medium   |
| D7  | Rasterized fills can paint outside their path under a color matrix                                                               | packages/pdf/src/groupOps.ts:70 (drawRaster)      |     2 |     3 | medium   |
| D8  | Linear image sampling applies nonlinear color changes in the wrong order relative to interpolation                               | packages/pdf/src/images.ts:92 (imageXObject)      |     2 |     4 | medium   |
| D9  | Rollback can exceed the engine's argument limit on a large export                                                                | packages/pdf/src/objects.ts:130 (rollback)        |     2 |     5 | low      |
| D10 | Test fixture gradient generation replaces non-finite coordinates with zeros in downstream arithmetic                             | packages/pdf/src/pbt.fixture.ts:112 (paint)       |     2 |     4 | low      |
| D11 | Raster fallback loses the clip-depth reset of an isolated group                                                                  | packages/pdf/src/groupOps.ts:106 (inPageFrame)    |     3 |     2 | medium   |
| D12 | A composite can visually erase text that remains searchable in the exported PDF                                                  | packages/pdf/src/groupOps.ts:133 (compositeGroup) |     3 |     1 | medium   |
| D13 | Texture fills lose linear filtering across the tile boundary                                                                     | packages/pdf/src/images.ts:254 (texturePattern)   |     4 |     1 | medium   |
| D14 | The nested-command fixture never generates composite or effects groups                                                           | packages/pdf/src/pbt.fixture.ts:206 (commands)    |     4 |     1 | low      |
| D15 | A singular parent transform drops a screen-space shader                                                                          | packages/pdf/src/groupOps.ts:57 (drawRaster)      |     4 |     2 | medium   |
| D16 | PDF export fades custom shader output by the group alpha even when the shader program does not honor group alpha                 | packages/pdf/src/groupOps.ts:81 (writeShader)     |     6 |     1 | medium   |
