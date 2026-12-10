# labkit.surface: saturation

Repeated blind reviews of the area `labkit.surface` (12 files, 1055 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.87. `skulkr scour report labkit.surface` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | claude |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $1.21 |    $0.46 |     3.7 |
|   3 | claude |        5 |   3 |        6 |   4 |   2 |        8.7 |    2.7 |    33.3% | $0.98 |    $0.39 |     3.1 |
|   4 | claude |        3 |   0 |        6 |   2 |   3 |        6.5 |    0.5 |     9.1% | $0.61 |    $0.50 |     2.0 |
|   5 | claude |        3 |   1 |        7 |   3 |   2 |        8.8 |    1.8 |    16.1% | $0.91 |    $0.55 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        6 |        7.1 |    1.1 |    20.5% |       – |
| all sources    | Chao2     |         5 |        7 |        5.0 |    2.5 |    26.3% |       – |
| codex × claude | Chapman   |         – |        7 |        9.5 |    2.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                                                                            | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Realm-dependent ShadowRoot/HTMLElement instanceof checks break shadow ancestry and padding-edge clipping for tiles in a same-origin iframe | packages/labkit/src/surface/clip.ts:124                                                                                                          |     1 |     1 |      0 | medium   |
| D2  | Releasing one key unobserves a shared element still watched by another key, so its resize changes stop arriving                            | packages/labkit/src/surface/useElementWatch.ts:30                                                                                                |     1 |     1 |      1 | medium   |
| D3  | inTopLayer loses :modal and :fullscreen matching in any browser that lacks one of the three pseudo-classes                                 | packages/labkit/src/surface/clip.ts:107 (inTopLayer)                                                                                             |     2 |     0 |      4 | low      |
| D4  | clipMarginEdges throws where the browser has no overflow-clip-margin, so the surface stops painting                                        | packages/labkit/src/surface/clip.ts:54 (clipMarginEdges)                                                                                         |     3 |     0 |      2 | high     |
| D5  | A painter registered after its tile's last frame is never called until something else dirties the tile                                     | packages/labkit/src/surface/tiledSurface.ts:202 (TiledSurface.holdPainter), packages/labkit/src/surface/useTiledSurface.ts:117 (registerPainter) |     3 |     0 |      3 | medium   |
| D6  | placeTile(id, null) on an id nothing holds reports a change and emits a spurious scope change                                              | packages/labkit/src/surface/tiledSurface.ts:169 (TiledSurface.placeTile)                                                                         |     3 |     0 |      1 | low      |
| D7  | hasClipBox counts overflow on table-internal boxes as clipping                                                                             | packages/labkit/src/surface/clip.ts:21 (hasClipBox)                                                                                              |     5 |     0 |      1 | low      |
