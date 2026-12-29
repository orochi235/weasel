# loupe: saturation

Repeated blind reviews of the area `loupe` (13 files, 1275 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D33 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr ledger report loupe` rewrites this file from the ledger.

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
|  11 | codex  |        1 |   1 |       13 |   9 |   2 |       31.4 |   18.4 |    41.0% | $0.15 |    $0.48 |     0.1 |
|  12 | codex  |        8 |   7 |       20 |  15 |   3 |       54.4 |   34.4 |    49.9% | $0.30 |    $0.33 |     1.7 |
|  13 | codex  |       12 |   5 |       24 |  13 |   8 |       33.8 |    9.8 |    29.5% | $0.39 |    $0.29 |     3.0 |
|  14 | codex  |       12 |   2 |       26 |  13 |   4 |       45.6 |   19.6 |    24.3% | $0.38 |    $0.28 |     2.5 |
|  15 | codex  |       12 |   1 |       27 |  12 |   5 |       40.4 |   13.4 |    18.3% | $0.36 |    $0.29 |     2.5 |
|  16 | codex  |        7 |   7 |       34 |  19 |   5 |       67.8 |   33.8 |    26.6% | $0.40 |    $0.24 |     2.5 |
|  17 | codex  |        6 |   2 |       36 |  17 |   9 |       51.1 |   15.1 |    21.3% | $0.41 |    $0.24 |     2.3 |
|  18 | codex  |        6 |   2 |       38 |  18 |   7 |       59.9 |   21.9 |    21.3% | $0.43 |    $0.24 |     2.5 |
|  19 | codex  |        5 |   1 |       39 |  18 |   8 |       58.2 |   19.2 |    20.2% | $0.33 |    $0.24 |     3.1 |
|  20 | codex  |        5 |   1 |       40 |  18 |   8 |       59.2 |   19.2 |    19.1% | $0.37 |    $0.24 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       13 |       17.8 |    4.8 |    17.1% |       – |
| all sources    | Chao2     |        20 |       40 |       20.0 |  145.0 |    78.4% |       – |
| codex × claude | Chapman   |         – |       40 |      185.0 |  145.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                             | where                                                                     | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A throwing requestRedraw on first retain leaves the readers count incremented with no release, stranding a phantom reader.                                                         | packages/loupe/src/canvasSource.ts:229 (retain)                           |     1 |     1 |      0 | medium   |
| D2  | A zero-area source box falls back to scale 1 and still returns sampled color, so it can hide a visible layer below.                                                                | packages/loupe/src/sampler.ts:139 (canvasPixelSource)                     |     1 |     1 |      1 | medium   |
| D3  | LoupeModel.sourceAt ignores a surface reporting the lens gone, so an eyedropper pick can read through an invisible lens                                                            | packages/loupe/src/model.ts:264 (createLoupeModel → sourceAt)             |     2 |     0 |      3 | low      |
| D4  | A surface whose subscribeFrame calls back synchronously makes createLoupeModel throw a ReferenceError when the lens is already gone                                                | packages/loupe/src/model.ts:179 (createLoupeModel, frame subscription)    |     2 |     0 |      1 | low      |
| D5  | holdPin on a blind point never samples the pin on a surface without subscribeFrame, so color keeps the previous aim's color                                                        | packages/loupe/src/model.ts:224 (holdPin / aimed)                         |     3 |     0 |      5 | medium   |
| D6  | A captured source on a 0×0 canvas warns that nothing calls capture() even though something does                                                                                    | packages/loupe/src/canvasSource.ts:178 (capture), :206 (frame)            |     3 |     0 |      1 | low      |
| D7  | A canvas source stays unreadable permanently once its canvas was tainted, even after the canvas is reset clean                                                                     | packages/loupe/src/canvasSource.ts:118 (createProbe), :178 (capture)      |     5 |     0 |      1 | low      |
| D8  | LoupeAim.now() returns the surface's own pointFor result uncopied while pinned, so a caller mutating it corrupts the surface's point                                               | packages/loupe/src/aim.ts:35 (createLoupeAim → now)                       |     6 |     0 |      1 | low      |
| D9  | pick(p) maps the point through the lens while the lens is hidden, though sourceAt treats a hidden lens as absent, so a pick reads magnified content that is not on screen          | packages/loupe/src/model.ts:215 (pick)                                    |     8 |     0 |      1 | low      |
| D10 | loupe.pick ignores the click's own client point and picks at the last hover position instead                                                                                       | packages/loupe/src/actions.ts:173 (createLoupeActions)                    |     9 |     0 |      2 | medium   |
| D11 | pick(p) maps a point outside the lens through the lens, while sourceAt returns p unchanged there, so the pick reads magnified content instead of what is under the point           | packages/loupe/src/model.ts:271 (createLoupeModel → pick)                 |    10 |     0 |      1 | low      |
| D12 | A model created with aimMode 'pinned' never samples its pin until something else moves the aim                                                                                     | packages/loupe/src/model.ts:197 (createLoupeModel)                        |    10 |     0 |      1 | low      |
| D13 | A clipboard write that rejects, rather than resolving to false, bypasses the refusal callback, leaving no fallback color to copy and an unhandled promise rejection                | packages/loupe/src/actions.ts:121                                         |    11 |     5 |      0 | medium   |
| D14 | pick samples through the lens at points in the invisible corners of a round lens, instead of what is under the point                                                               | packages/loupe/src/model.ts:281 (createLoupeModel.pick)                   |    12 |     1 |      0 | medium   |
| D15 | Switching the aim mode to Glass does not resample, leaving the readout at the old aim                                                                                              | packages/loupe/src/model.ts:261 (createLoupeModel.setAimMode)             |    12 |     4 |      0 | medium   |
| D16 | A color callback that moves the aim during settle can cause the next deferred aim sample to be lost                                                                                | packages/loupe/src/model.ts:210 (createLoupeModel settle)                 |    12 |     4 |      0 | medium   |
| D17 | Rounding the composited alpha can make the sampler discard a lower layer that would change the returned color                                                                      | packages/loupe/src/sampler.ts:43 (compositeOver, createSampler)           |    12 |     4 |      0 | low      |
| D18 | A leader can be drawn between a square and a circle that already overlap                                                                                                           | packages/loupe/src/reticle.ts:82 (leaderBetween)                          |    12 |     4 |      0 | low      |
| D19 | A clean capture can remain unreadable after the original canvas is reset                                                                                                           | packages/loupe/src/canvasSource.ts:216 (createCanvasSource.capture)       |    12 |     4 |      0 | medium   |
| D20 | The combined pick action reads dropping from the wrong object                                                                                                                      | packages/loupe/src/actions.ts:237 (createLoupeActions)                    |    12 |     4 |      0 | medium   |
| D21 | Reading the color leaves a restored pin's deferred sample pending                                                                                                                  | packages/loupe/src/model.ts:239 (createLoupeModel.color)                  |    13 |     4 |      0 | medium   |
| D22 | Reading a model after its surface is gone leaves teardown pending                                                                                                                  | packages/loupe/src/model.ts:234 (createLoupeModel getters)                |    13 |     2 |      0 | medium   |
| D23 | A leave during the loupe's aim callback can be overwritten by the same hover                                                                                                       | packages/loupe/src/eyedropper.ts:71 (createEyedropperModel.hover)         |    13 |     3 |      0 | medium   |
| D24 | A failed first retain can leave a captured frame held with zero readers                                                                                                            | packages/loupe/src/canvasSource.ts:259 (createCanvasSource.retain)        |    13 |     2 |      0 | low      |
| D25 | The surface type accepts one-way pin transforms that construction rejects                                                                                                          | packages/loupe/src/model.ts:55 (LoupeSurface)                             |    13 |     1 |      0 | low      |
| D26 | Round outlines that touch between the sampled points are reported as separate                                                                                                      | packages/loupe/src/reticle.ts:47 (ellipseReaches)                         |    14 |     2 |      0 | low      |
| D27 | A pending pin sample can let a pick run after the model is disposed                                                                                                                | packages/loupe/src/model.ts:228 (createLoupeModel)                        |    14 |     1 |      0 | medium   |
| D28 | An asynchronous read can composite layers that were absent when it started                                                                                                         | packages/loupe/src/sampler.ts:103 (createSampler)                         |    15 |     1 |      0 | low      |
| D29 | A reentrant loupe lookup during hover can start a read after the eyedropper is torn down                                                                                           | packages/loupe/src/eyedropper.ts:79 (createEyedropperModel.hover)         |    16 |     1 |      0 | medium   |
| D30 | A loupe created in Glass mode never samples its initial aim on its own                                                                                                             | packages/loupe/src/model.ts:247 (createLoupeModel)                        |    16 |     4 |      0 | medium   |
| D31 | A settled Glass or pinned readout stops following the aim across frames                                                                                                            | packages/loupe/src/model.ts:245 (createLoupeModel)                        |    16 |     2 |      0 | medium   |
| D32 | Clearing the readout while hidden leaves a framed loupe empty when shown again                                                                                                     | packages/loupe/src/model.ts:329 (createLoupeModel.resample)               |    16 |     1 |      0 | medium   |
| D33 | An axis-aligned leader from a collapsed lens can have NaN endpoints                                                                                                                | packages/loupe/src/reticle.ts:32 (rimReach)                               |    16 |     5 |      0 | low      |
| D34 | An asynchronous sampler can composite layers read at different points                                                                                                              | packages/loupe/src/sampler.ts:102 (createSampler.rgba)                    |    16 |     4 |      0 | medium   |
| D35 | The retain documentation promises an automatic hold that canvasPixelSource never takes                                                                                             | packages/loupe/src/canvasSource.ts:66 (CanvasSource.retain documentation) |    16 |     2 |      0 | low      |
| D36 | A surface sample can overwrite a newer aim's color                                                                                                                                 | packages/loupe/src/model.ts:213 (createAimColor.sample)                   |    17 |     1 |      0 | medium   |
| D37 | A restored pin can stay unsampled during source lookups through sourceAt                                                                                                           | packages/loupe/src/model.ts:322 (createLoupeModel.sourceAt)               |    17 |     3 |      0 | low      |
| D38 | The eyedropper drops a color that the loupe can sample under its own lens                                                                                                          | packages/loupe/src/model.ts:324 (sourceAt)                                |    18 |     2 |      0 | medium   |
| D39 | Releasing either Shift key ends peek while the other Shift is still held                                                                                                           | packages/loupe/src/actions.ts:267 (createLoupeActions)                    |    18 |     1 |      0 | low      |
| D40 | A surface that delivers its initial frame synchronously on subscribe does so before an initially pinned aim can request sampling, so the pin misses that frame and stays unsampled | packages/loupe/src/model.ts:245 (createLoupeModel)                        |    19 |     1 |      0 | medium   |
| D41 | Restoring a pin samples it while the lens still covers it                                                                                                                          | packages/loupe/src/model.ts:306 (createLoupeModel.holdPin)                |    20 |     1 |      0 | low      |
