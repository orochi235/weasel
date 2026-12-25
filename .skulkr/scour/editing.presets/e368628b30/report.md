# editing.presets: saturation

Repeated blind reviews of the area `editing.presets` (12 files, 357 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.35, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.35. `skulkr scour report editing.presets` rewrites this file from the ledger.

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
|   7 | codex  |        2 |   2 |        3 |   3 |   0 |        5.6 |    2.6 |    85.7% | $0.30 |    $1.14 |     1.1 |
|   8 | codex  |        2 |   1 |        4 |   3 |   1 |        5.3 |    1.3 |    54.8% | $0.35 |    $0.94 |     1.5 |
|   9 | codex  |        3 |   1 |        5 |   3 |   1 |        6.3 |    1.3 |    34.6% | $0.37 |    $0.83 |     1.7 |
|  10 | codex  |        2 |   0 |        5 |   3 |   0 |        7.7 |    2.7 |    27.0% | $0.32 |    $0.89 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        4 |        4.8 |    0.8 |    13.3% |       – |
| all sources    | Chao2     |        10 |        5 |       10.0 |    2.7 |    27.0% |       – |
| codex × claude | Chapman   |         – |        5 |        5.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                               | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Double-click group entry ignores the host's custom pickBest and uses the default best-hit picker, so it can enter a different group than the press selected | packages/editing/src/presets/select.ts:18                           |     6 |     1 |      0 | low      |
| D2  | The standalone select tool binds a group exit action its preset never installs                                                                              | packages/editing/src/presets/tools.ts:23 (selectToolsOfferedPreset) |     7 |     4 |      0 | medium   |
| D3  | Clicking out of an entered group in a secondary view tests the primary view's bounds                                                                        | packages/editing/src/presets/select.ts:26 (selectPreset.build)      |     7 |     1 |      0 | low      |
| D4  | The select preset honors a picker override that a tools takeover promises to ignore                                                                         | packages/editing/src/presets/select.ts:20 (selectPreset)            |     8 |     3 |      0 | medium   |
| D5  | Group entry can choose a different group from the press that selected it                                                                                    | packages/editing/src/presets/select.ts:22 (selectPreset.build)      |     9 |     1 |      0 | medium   |
