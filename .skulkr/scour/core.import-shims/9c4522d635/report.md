# core.import-shims: saturation

Repeated blind reviews of the area `core.import-shims` (13 files, 603 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $0.28. `skulkr scour report core.import-shims` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        2 |        2.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         6 |        2 |        6.0 |    0.0 |     0.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                             | where                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | Loading scene history through the engine entry can leave layout edits unreplayable | packages/core/src/import-shims/engine.ts:115 (loadScene)             |     4 |     3 | medium   |
| D2  | Render workers have no worker-entry export for registering custom node painters    | packages/core/src/import-shims/render-worker.ts:4 (serveSceneRender) |     4 |     1 | low      |
