# editing.presets: saturation

Repeated blind reviews of the area `editing.presets` (12 files, 357 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). No new defect is expected. `skulkr scour report editing.presets` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.15 |        – |     0.1 |
|   2 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.52 |        – |     0.9 |
|   3 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $1.00 |        – |     1.8 |
|   4 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.59 |        – |     0.9 |
|   5 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.72 |        – |     1.3 |
|   6 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.13 |    $3.11 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude         | Chao2     |         4 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         6 |        1 |        6.0 |    0.0 |     0.0% |       – |
| codex × claude | Chapman   |         – |        1 |        1.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                     | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------|------:|------:|-------:|----------|
| D1  | Double-click group entry ignores the host's custom pickBest and uses the default best-hit picker, so it can enter a different group than the press selected | packages/editing/src/presets/select.ts:18 |     6 |     1 |      0 | low      |
