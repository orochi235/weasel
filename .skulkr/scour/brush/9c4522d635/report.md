# brush: saturation

Repeated blind reviews of the area `brush` (2 files, 47 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $0.18. `skulkr scour report brush` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.15 |        – |     0.1 |
|   2 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.20 |        – |     0.1 |
|   3 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.49 |     0.1 |
|   4 | codex  |        3 |   3 |        4 |   4 |   0 |        8.5 |    4.5 |    81.8% | $0.21 |    $0.17 |     0.5 |
|   5 | codex  |        3 |   0 |        4 |   1 |   3 |        4.1 |    0.1 |     5.7% | $0.22 |    $0.23 |     0.6 |
|   6 | codex  |        2 |   0 |        4 |   1 |   1 |        4.0 |    0.0 |     7.9% | $0.23 |    $0.29 |     0.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        3.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         6 |        4 |        6.0 |    0.0 |     7.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                    | where                                               | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------|-----------------------------------------------------|------:|------:|----------|
| D1  | Nonnumeric size option is mapped to the shared pixel-size key instead of raising an error | packages/brush/src/brushSize.ts:19                  |     3 |     1 | low      |
| D2  | Nested brush sizes silently keep separate values instead of being shared                  | packages/brush/src/brushSize.ts:45 (shareBrushSize) |     4 |     3 | medium   |
| D3  | Nested sizes bypass screen-pixel validation                                               | packages/brush/src/brushSize.ts:39 (shareBrushSize) |     4 |     2 | medium   |
| D4  | Deleted custom brushes leave permanent cache entries                                      | packages/brush/src/brushSize.ts:45 (shareBrushSize) |     4 |     3 | low      |
