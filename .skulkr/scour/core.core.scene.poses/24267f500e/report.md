# core.core.scene.poses: saturation

Repeated blind reviews of the area `core.core.scene.poses` (12 files, 1545 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.23. `skulkr scour report core.core.scene.poses` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.22 |    $0.22 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        5.0 |    2.0 |    66.7% |       – |
| all sources | Chao2     |         3 |        3 |        2.0 |    2.0 |    66.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                          | where                                                          | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | Replacing a node via spec reconciliation re-adds its unchanged descendants from their original specs, resetting live edits (e.g. a drag) to fields unchanged between spec lists | packages/core/src/core/scene/reconcileSpecs.ts:54              |     – |     0 | medium   |
| D2  | Pose feed does not report a node replaced under the same id with a different kind when its pose, data and layer are unchanged, so a renderer keeps drawing the old kind         | packages/core/src/core/scene/poseFeed.ts:42 (snapshot compare) |     1 |     1 | medium   |
| D3  | Clearing a ply from the wrong node deletes its saved claim, so on reinstall the ply's precedence changes and it can override a writer that was above it                         | packages/core/src/core/scene/plyStacks.ts:58                   |     2 |     1 | –        |
