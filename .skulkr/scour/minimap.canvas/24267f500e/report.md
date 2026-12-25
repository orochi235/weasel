# minimap.canvas: saturation

Repeated blind reviews of the area `minimap.canvas` (4 files, 631 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $0.33. `skulkr scour report minimap.canvas` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   5 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $0.35 |    $0.08 |     1.5 |
|   3 | codex  |        5 |   1 |        7 |   3 |   3 |        8.0 |    1.0 |    12.5% | $0.31 |    $0.11 |     1.1 |
|   4 | codex  |        4 |   0 |        7 |   2 |   2 |        7.8 |    0.8 |     7.5% | $0.33 |    $0.16 |     1.3 |
|   5 | codex  |        5 |   1 |        8 |   3 |   0 |       10.4 |    2.4 |    11.4% | $0.34 |    $0.18 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        9 |       14.0 |    5.0 |    16.0% |       – |
| all sources | Chao2     |         6 |        9 |        5.0 |    5.0 |    16.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                  | where                                                                             | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Minimap pan ignores the release position because onEnd is empty and the camera updates only in onMove                                                                   | packages/minimap/src/actions.ts:100                                               |     – |     0 | low      |
| D2  | One-finger minimap pan jumps when it resumes after a pinch in which only the second finger moved, because the pan is marked for rebasing only by its own finger's moves | packages/minimap/src/actions.ts:93                                                |     1 |     4 | medium   |
| D3  | Two embedded minimaps use the same zoom limits instead of each keeping its own                                                                                          | packages/minimap/src/createMinimapContribution.ts:187 (createMinimapContribution) |     2 |     4 | medium   |
| D4  | Embedded custom fit callbacks can stay stale across redraws                                                                                                             | packages/minimap/src/createMinimapContribution.ts:156 (fitCamera)                 |     2 |     3 | medium   |
| D5  | Embedded minimap fit includes layers that its layer filter removes                                                                                                      | packages/minimap/src/createMinimapContribution.ts:160 (fitCamera)                 |     2 |     4 | medium   |
| D6  | Detached minimap callback documentation wrongly promises an unchanged scale                                                                                             | packages/minimap/src/MinimapCanvas.tsx:34 (MinimapCanvasProps)                    |     2 |     1 | low      |
| D7  | Main-canvas inertia keeps moving the view after minimap input                                                                                                           | packages/minimap/src/actions.ts:41 (centerRootOn)                                 |     2 |     1 | medium   |
| D8  | A detached minimap marker can miss an aim change that happens during mount                                                                                              | packages/minimap/src/MinimapCanvas.tsx:167 (MinimapCanvasInner)                   |     3 |     3 | medium   |
| D9  | Lifting the finger that owns a pan can snap the view away from the pinch result                                                                                         | packages/minimap/src/actions.ts:107 (createMinimapPanAction)                      |     5 |     1 | medium   |
