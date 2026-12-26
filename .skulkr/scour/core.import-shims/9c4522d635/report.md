# core.import-shims: saturation

Repeated blind reviews of the area `core.import-shims` (13 files, 603 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.43, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.43. `skulkr scour report core.import-shims` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.15 |        – |     0.1 |
|   2 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.20 |        – |     0.1 |
|   3 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.13 |        – |     0.1 |
|   4 | codex  |        2 |   2 |        2 |   2 |   0 |        2.8 |    0.8 |    60.0% | $0.18 |    $0.33 |     1.1 |
|   5 | codex  |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    22.2% | $0.29 |    $0.47 |     1.0 |
|   6 | codex  |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |     0.0% | $0.36 |    $0.65 |     1.2 |
|   7 | codex  |        1 |   1 |        3 |   2 |   0 |        3.9 |    0.9 |    30.0% | $0.40 |    $0.57 |     1.7 |
|   8 | codex  |        2 |   2 |        5 |   4 |   0 |       10.3 |    5.3 |    52.2% | $0.40 |    $0.42 |     1.8 |
|   9 | codex  |        2 |   2 |        7 |   6 |   0 |       20.3 |   13.3 |    63.5% | $0.40 |    $0.36 |     1.7 |
|  10 | codex  |        1 |   0 |        7 |   5 |   1 |       11.5 |    4.5 |    47.9% | $0.40 |    $0.42 |     1.8 |
|  11 | codex  |        2 |   0 |        7 |   3 |   3 |        8.4 |    1.4 |    20.8% | $0.46 |    $0.48 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        5 |        5.5 |    0.5 |    14.3% |       – |
| all sources | Chao2     |        11 |        7 |       11.0 |    1.4 |    20.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | Loading scene history through the engine entry can leave layout edits unreplayable                                                          | packages/core/src/import-shims/engine.ts:115 (loadScene)             |     4 |     3 | medium   |
| D2  | Render workers have no worker-entry export for registering custom node painters                                                             | packages/core/src/import-shims/render-worker.ts:4 (serveSceneRender) |     4 |     1 | low      |
| D3  | Boolean groups lose ordinary shape operands when loaded through the engine entry alone                                                      | packages/core/src/import-shims/engine.ts:70 (booleanOfChildren)      |     7 |     2 | medium   |
| D4  | The worker entry exports the default painter but not its matching cull bounds, so a worker that wraps the default painter cannot reuse them | packages/core/src/import-shims/render-worker.ts:15 (defaultDrawOne)  |     8 |     2 | low      |
| D5  | The engine entry's boolean derivation ignores explicit clips on group operands                                                              | packages/core/src/import-shims/engine.ts:70 (booleanOfChildren)      |     8 |     1 | medium   |
| D6  | Importing the engine entry loads the 2D polygon clipper                                                                                     | packages/core/src/import-shims/engine.ts:20 (booleanOfPaths)         |     9 |     2 | medium   |
| D7  | Loading mesh helpers can replace an active custom mesh paint kind                                                                           | packages/core/src/import-shims/mesh.ts:3 (mesh registration import)  |     9 |     1 | low      |
