# select: saturation

Repeated blind reviews of the area `select` (6 files, 191 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.46, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.46. `skulkr scour report select` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.46 |    $0.67 |     0.5 |
|   3 | claude |        3 |   2 |        3 |   2 |   1 |        3.3 |    0.3 |    33.3% | $0.32 |    $0.33 |     0.5 |
|   4 | claude |        1 |   0 |        3 |   2 |   0 |        3.8 |    0.8 |    24.0% | $0.32 |    $0.44 |     0.5 |
|   5 | claude |        1 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |    11.1% | $0.36 |    $0.56 |     0.7 |
|   6 | codex  |        0 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |    11.9% | $0.14 |    $0.60 |     0.2 |
|   7 | codex  |        4 |   4 |        7 |   5 |   1 |       11.3 |    4.3 |    46.9% | $0.24 |    $0.29 |     1.0 |
|   8 | codex  |        3 |   0 |        7 |   2 |   4 |        7.4 |    0.4 |     9.8% | $0.23 |    $0.33 |     0.7 |
|   9 | codex  |        1 |   0 |        7 |   2 |   3 |        7.6 |    0.6 |    10.4% | $0.21 |    $0.36 |     0.5 |
|  10 | codex  |        4 |   0 |        7 |   1 |   2 |        7.2 |    0.2 |     3.8% | $0.22 |    $0.39 |     0.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |        4 |        4.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |        10 |        7 |       10.0 |    4.0 |    36.4% |       – |
| codex × claude | Chapman   |         – |        7 |       11.0 |    4.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                          | where                                                    | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Ordered range selection keeps duplicate IDs when the visible order repeats an ID, so Selection.ids can hold the same item twice | packages/select/src/select.ts:78                         |     1 |     1 |      2 | low      |
| D2  | A toggle keeps duplicate ids that were already in the incoming selection, so Selection.ids can hold the same item twice         | packages/select/src/select.ts:65 (select, toggle branch) |     3 |     0 |      1 | low      |
| D3  | holderOf and outermost loop forever when parentOf contains a cycle                                                              | packages/select/src/tree.ts:7 (holderOf)                 |     3 |     0 |      2 | low      |
| D4  | A null row ID cannot serve as a range anchor                                                                                    | packages/select/src/select.ts:69 (select)                |     7 |     3 |      0 | low      |
| D5  | A selected undefined ID cannot hold itself                                                                                      | packages/select/src/tree.ts:9 (holderOf)                 |     7 |     3 |      0 | low      |
| D6  | A parent cycle through selected IDs makes outermost silently clear them from the selection                                      | packages/select/src/tree.ts:24 (outermost)               |     7 |     4 |      0 | low      |
| D7  | A one-run property replay fails the default coverage thresholds                                                                 | packages/select/src/pbt.fixture.ts:7 (runs)              |     7 |     2 |      0 | low      |
