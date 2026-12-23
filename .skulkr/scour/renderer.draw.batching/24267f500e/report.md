# renderer.draw.batching: saturation

Repeated blind reviews of the area `renderer.draw.batching` (9 files, 1268 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.35). The next defect should cost about $0.31. `skulkr scour report renderer.draw.batching` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.2 |
|   2 | codex  |        3 |   3 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.57 |    $0.20 |     2.7 |
|   3 | codex  |        3 |   1 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $0.48 |    $0.26 |     2.0 |
|   4 | codex  |        4 |   1 |        6 |   3 |   1 |        7.1 |    1.1 |    22.3% | $0.58 |    $0.31 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        6 |        7.2 |    1.2 |    23.4% |       – |
| claude      | Chao2     |         4 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         9 |        6 |        4.0 |    0.4 |    11.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                                  | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | A clip's stencil pop is flattened at a different tolerance than its push, leaving stale clip bits | packages/renderer/src/draw/clip.ts:239 (rasterizePathToStencil)        |     1 |     1 | medium   |
| D2  | A short interior trim takes its vertex colors from invisible stroke segments                      | packages/renderer/src/draw/clippedTrim.ts:112 (markAndCover)           |     2 |     3 | medium   |
| D3  | A custom stroke paint can leave trim coverage in stencil bit 0                                    | packages/renderer/src/draw/clippedTrim.ts:127 (markAndCover)           |     2 |     3 | medium   |
| D4  | Corner expansion turns empty vertex color arrays into invalid colors                              | packages/renderer/src/draw/cornersResolved.ts:26 (withCornersResolved) |     2 |     2 | medium   |
| D5  | A registered paint whose name ends in -gradient is wrongly given the ribbon's trim attribute      | packages/renderer/src/draw/clippedTrim.ts:125 (markAndCover)           |     3 |     1 | low      |
| D6  | Large strokes clip a registered paint's vertex displacement to the original ribbon                | packages/renderer/src/draw/clippedTrim.ts:99 (markAndCover)            |     4 |     1 | medium   |
