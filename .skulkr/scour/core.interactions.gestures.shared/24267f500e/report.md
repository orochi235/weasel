# core.interactions.gestures.shared: saturation

Repeated blind reviews of the area `core.interactions.gestures.shared` (6 files, 691 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.96). The next defect should cost about $0.25. `skulkr scour report core.interactions.gestures.shared` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.18 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| all sources | Chao2     |         3 |        2 |        2.0 |    0.7 |    50.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                        | where                                                                                  | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | screenTolerance applies the parallax plane factor on top of an already plane-derived view scale, so tolerances under inPlane are scaled twice | packages/core/src/interactions/gestures/shared/screenTolerance.ts:16 (screenTolerance) |     1 |     1 | medium   |
| D2  | Returned resize handles share the canonical table's mutable anchor object, so editing one corrupts later resize anchors globally              | packages/core/src/interactions/gestures/resizeHandles.ts:143                           |     2 |     1 | p3       |
