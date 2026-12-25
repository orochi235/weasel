# ui.icons: saturation

Repeated blind reviews of the area `ui.icons` (1 file, 1021 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $0.26. `skulkr scour report ui.icons` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.10 |    $0.11 |     0.6 |
|   3 | codex  |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.11 |    $0.22 |     0.6 |
|   4 | codex  |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.09 |    $0.31 |     0.6 |
|   5 | codex  |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.11 |    $0.41 |     0.5 |
|   6 | codex  |        1 |   1 |        2 |   2 |   0 |        2.8 |    0.8 |    71.4% | $0.24 |    $0.33 |     0.7 |
|   7 | codex  |        0 |   0 |        2 |   2 |   0 |        2.9 |    0.9 |    75.0% | $0.08 |    $0.37 |     0.4 |
|   8 | codex  |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    25.9% | $0.25 |    $0.49 |     0.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         8 |        2 |        8.0 |    0.0 |    25.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                    | where                                                    | first | codex | severity |
|-----|---------------------------------------------------------------------------|----------------------------------------------------------|------:|------:|----------|
| D1  | Importing the UI glyph table alone leaves its qualified names unavailable | packages/ui/src/icons.gen.ts:723 (IconName augmentation) |     2 |     1 | medium   |
| D2  | MARK_GROUP documents a restriction that the mark API does not enforce     | packages/ui/src/icons.gen.ts:729 (MARK_GROUP)            |     6 |     2 | low      |
