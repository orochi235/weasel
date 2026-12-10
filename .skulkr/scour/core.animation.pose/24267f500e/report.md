# core.animation.pose: saturation

Repeated blind reviews of the area `core.animation.pose` (6 files, 1093 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.31. `skulkr scour report core.animation.pose` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.22 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        5.0 |    2.0 |    66.7% |       – |
| claude      | Chao2     |        23 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        26 |        4 |        2.0 |    2.9 |    48.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                              | where                                                           | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------|
| D1  | A canceled glide won't restart while an unrelated transition animates the same key, so the node stays short of its slot                                             | packages/core/src/animation/reflow.ts:155 (onCourse)            |     2 |     1 | low      |
| D2  | A rejected tween (e.g. ms NaN) still writes and records its destination pose, because the transform is recorded before the animator validates and throws            | packages/core/src/animation/poseHelpers.ts:110 (tweenPose)      |     – |     0 | medium   |
| D3  | Reflow transitions sharing an animator derive tween keys from node ID alone, so disposing one cancels the other's glide for the same ID and leaves a stale override | packages/core/src/animation/reflow.ts:49                        |     – |     0 | medium   |
| D4  | scenePoseTarget's shape check reads the caller's descriptor instead of the one the target was built with                                                            | packages/core/src/animation/poseTarget.ts:205 (scenePoseTarget) |     – |     0 | –        |
