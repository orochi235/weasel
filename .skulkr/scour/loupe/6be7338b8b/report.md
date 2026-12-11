# loupe: saturation

Repeated blind reviews of the area `loupe` (11 files, 1275 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.66. `skulkr scour report loupe` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.80 |    $0.24 |     1.4 |
|   3 | claude |        3 |   2 |        6 |   5 |   1 |        9.3 |    3.3 |    59.5% | $0.67 |    $0.27 |     2.2 |
|   4 | claude |        1 |   0 |        6 |   4 |   2 |        9.0 |    3.0 |    37.5% | $0.44 |    $0.35 |     1.4 |
|   5 | claude |        2 |   1 |        7 |   5 |   1 |       11.0 |    4.0 |    45.5% | $0.44 |    $0.36 |     1.4 |
|   6 | claude |        3 |   1 |        8 |   5 |   2 |       13.2 |    5.2 |    33.2% | $0.59 |    $0.39 |     1.9 |
|   7 | claude |        0 |   0 |        8 |   5 |   2 |       13.4 |    5.4 |    33.9% | $0.25 |    $0.42 |     1.2 |
|   8 | claude |        3 |   1 |        9 |   6 |   1 |       15.6 |    6.6 |    35.8% | $0.87 |    $0.47 |     1.4 |
|   9 | claude |        1 |   1 |       10 |   7 |   1 |       19.3 |    9.3 |    39.8% | $0.94 |    $0.52 |     1.8 |
|  10 | claude |        3 |   2 |       12 |   8 |   2 |       26.4 |   14.4 |    37.9% | $0.93 |    $0.51 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         2 |        3 |        3.3 |    0.3 |    25.0% |       – |
| all sources    | Chao2     |        10 |       12 |       10.0 |   14.4 |    37.9% |       – |
| codex × claude | Chapman   |         – |       12 |       17.0 |    5.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                    | where                                                                  | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A throwing requestRedraw on first retain leaves the readers count incremented with no release, stranding a phantom reader.                                                | packages/loupe/src/canvasSource.ts:229 (retain)                        |     1 |     1 |      0 | medium   |
| D2  | A zero-area source box falls back to scale 1 and still returns sampled color, so it can hide a visible layer below.                                                       | packages/loupe/src/sampler.ts:139 (canvasPixelSource)                  |     1 |     1 |      1 | medium   |
| D3  | LoupeModel.sourceAt ignores a surface reporting the lens gone, so an eyedropper pick can read through an invisible lens                                                   | packages/loupe/src/model.ts:264 (createLoupeModel → sourceAt)          |     2 |     0 |      3 | low      |
| D4  | A surface whose subscribeFrame calls back synchronously makes createLoupeModel throw a ReferenceError when the lens is already gone                                       | packages/loupe/src/model.ts:179 (createLoupeModel, frame subscription) |     2 |     0 |      1 | low      |
| D5  | holdPin on a blind point never samples the pin on a surface without subscribeFrame, so color keeps the previous aim's color                                               | packages/loupe/src/model.ts:224 (holdPin / aimed)                      |     3 |     0 |      5 | medium   |
| D6  | A captured source on a 0×0 canvas warns that nothing calls capture() even though something does                                                                           | packages/loupe/src/canvasSource.ts:178 (capture), :206 (frame)         |     3 |     0 |      1 | low      |
| D7  | A canvas source stays unreadable permanently once its canvas was tainted, even after the canvas is reset clean                                                            | packages/loupe/src/canvasSource.ts:118 (createProbe), :178 (capture)   |     5 |     0 |      1 | low      |
| D8  | LoupeAim.now() returns the surface's own pointFor result uncopied while pinned, so a caller mutating it corrupts the surface's point                                      | packages/loupe/src/aim.ts:35 (createLoupeAim → now)                    |     6 |     0 |      1 | low      |
| D9  | pick(p) maps the point through the lens while the lens is hidden, though sourceAt treats a hidden lens as absent, so a pick reads magnified content that is not on screen | packages/loupe/src/model.ts:215 (pick)                                 |     8 |     0 |      1 | low      |
| D10 | loupe.pick ignores the click's own client point and picks at the last hover position instead                                                                              | packages/loupe/src/actions.ts:173 (createLoupeActions)                 |     9 |     0 |      2 | medium   |
| D11 | pick(p) maps a point outside the lens through the lens, while sourceAt returns p unchanged there, so the pick reads magnified content instead of what is under the point  | packages/loupe/src/model.ts:271 (createLoupeModel → pick)              |    10 |     0 |      1 | low      |
| D12 | A model created with aimMode 'pinned' never samples its pin until something else moves the aim                                                                            | packages/loupe/src/model.ts:197 (createLoupeModel)                     |    10 |     0 |      1 | low      |
