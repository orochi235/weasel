# renderer.batch: saturation

Repeated blind reviews of the area `renderer.batch` (4 files, 862 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $0.45. `skulkr scour report renderer.batch` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        6 |   6 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $0.35 |    $0.07 |     2.4 |
|   3 | codex  |        3 |   0 |        5 |   2 |   3 |        5.4 |    0.4 |    10.0% | $0.25 |    $0.12 |     1.9 |
|   4 | codex  |        4 |   0 |        5 |   1 |   2 |        5.2 |    0.2 |     3.9% | $0.27 |    $0.18 |     1.8 |
|   5 | codex  |        3 |   0 |        5 |   1 |   1 |        5.0 |    0.0 |     4.8% | $0.24 |    $0.22 |     1.7 |
|   6 | codex  |        2 |   1 |        6 |   2 |   1 |        6.4 |    0.4 |    11.1% | $0.34 |    $0.24 |     1.6 |
|   7 | codex  |        1 |   0 |        6 |   1 |   2 |        6.2 |    0.2 |     3.7% | $0.29 |    $0.29 |     1.2 |
|   8 | codex  |        1 |   0 |        6 |   1 |   1 |        6.0 |    0.0 |     4.6% | $0.38 |    $0.35 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         9 |        6 |        8.0 |    0.0 |     4.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                       | where                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | A hull can discard a real clip edge at the right edge of a wide canvas                       | packages/renderer/src/batchHull.ts:316 (planesOf)          |     2 |     4 | low      |
| D2  | A loss watch accepts targets that it cannot detach from                                      | packages/renderer/src/contextLoss.ts:39 (watchContextLoss) |     2 |     4 | low      |
| D3  | Fully clipped meshes can grow a single draw run beyond its vertex cap                        | packages/renderer/src/batchStage.ts:139 (fitMesh)          |     2 |     3 | medium   |
| D4  | A boundary-only rectangle cut returns a drawable vertex count                                | packages/renderer/src/batchClip.ts:248 (clipEdge)          |     2 |     1 | low      |
| D5  | Single-sample WebGPU hulls use the WebGL horizontal-edge tie rule                            | packages/renderer/src/batchHull.ts:312 (planesOf)          |     2 |     2 | medium   |
| D6  | A clipped mesh can exceed the batch cap even when it draws pixels                            | packages/renderer/src/batchStage.ts:163 (appendFan)        |     2 |     3 | low      |
| D7  | A diagonal hull edge can disappear when its projected origin falls outside the packing range | packages/renderer/src/batchHull.ts:333 (planesOf)          |     6 |     3 | low      |
