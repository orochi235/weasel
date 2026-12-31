# renderer.batch: saturation

Repeated blind reviews of the area `renderer.batch` (4 files, 862 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.39, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.39. `skulkr ledger report renderer.batch` rewrites this file from the ledger.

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
|   9 | codex  |        1 |   1 |        7 |   2 |   1 |        7.4 |    0.4 |     9.9% | $0.44 |    $0.37 |     2.2 |
|  10 | codex  |        3 |   2 |        9 |   3 |   2 |       11.0 |    2.0 |    12.4% | $0.45 |    $0.34 |     2.9 |
|  11 | codex  |        1 |   0 |        9 |   3 |   1 |       10.4 |    1.4 |    12.8% | $0.46 |    $0.39 |     3.0 |
|  12 | codex  |        1 |   1 |       10 |   4 |   1 |       12.8 |    2.8 |    16.6% | $0.44 |    $0.39 |     3.3 |
|  13 | codex  |        1 |   1 |       11 |   5 |   1 |       15.6 |    4.6 |    20.2% | $0.44 |    $0.40 |     3.8 |
|  14 | codex  |        1 |   1 |       12 |   6 |   1 |       19.0 |    7.0 |    23.4% | $0.55 |    $0.41 |     4.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        5.0 |    2.0 |    66.7% |       – |
| all sources | Chao2     |        15 |       12 |       14.0 |    7.0 |    23.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                        | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | A hull can discard a real clip edge at the right edge of a wide canvas                                                    | packages/renderer/src/batchHull.ts:316 (planesOf)            |     2 |     4 | low      |
| D2  | A loss watch accepts targets that it cannot detach from                                                                   | packages/renderer/src/contextLoss.ts:39 (watchContextLoss)   |     2 |     4 | low      |
| D3  | Fully clipped meshes can grow a single draw run beyond its vertex cap                                                     | packages/renderer/src/batchStage.ts:139 (fitMesh)            |     2 |     3 | medium   |
| D4  | A boundary-only rectangle cut returns a drawable vertex count                                                             | packages/renderer/src/batchClip.ts:248 (clipEdge)            |     2 |     1 | low      |
| D5  | Single-sample WebGPU hulls use the WebGL horizontal-edge tie rule                                                         | packages/renderer/src/batchHull.ts:312 (planesOf)            |     2 |     2 | medium   |
| D6  | A clipped mesh can exceed the batch cap even when it draws pixels                                                         | packages/renderer/src/batchStage.ts:163 (appendFan)          |     2 |     3 | low      |
| D7  | A diagonal hull edge can disappear when its projected origin falls outside the packing range                              | packages/renderer/src/batchHull.ts:333 (planesOf)            |     6 |     3 | low      |
| D8  | Hull clipping drops a visible edge beyond device pixel 16384                                                              | packages/renderer/src/batchHull.ts:350 (planesOf)            |     9 |     3 | low      |
| D9  | Snapping a collinear polygon can turn a zero-area clip into visible pixels                                                | packages/renderer/src/batchHull.ts:162 (buildHull)           |    10 |     1 | low      |
| D10 | A convex polygon touching the clip along an edge can be reported as nonempty                                              | packages/renderer/src/batchClip.ts:203 (cutConvexPolygon)    |    10 |     1 | low      |
| D11 | Snapping can turn a fully retraced (zero-area) clip into a filled triangle                                                | packages/renderer/src/batchHull.ts:175 (buildHull)           |    12 |     1 | low      |
| D12 | Offscreen hull edges can disagree with the stencil after viewport clipping                                                | packages/renderer/src/batchHull.ts:344 (planesOf)            |    13 |     1 | low      |
| D13 | The hull module documentation promises stencil clipping on multisampled targets where the renderer actually cuts geometry | packages/renderer/src/batchHull.ts:16 (module documentation) |    14 |     1 | low      |
