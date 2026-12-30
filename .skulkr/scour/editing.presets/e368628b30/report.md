# editing.presets: saturation

Repeated blind reviews of the area `editing.presets` (13 files, 357 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.83, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.83. `skulkr ledger report editing.presets` rewrites this file from the ledger.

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
|  11 | codex  |        1 |   1 |        6 |   4 |   0 |       11.5 |    5.5 |    34.1% | $0.39 |    $0.81 |     2.5 |
|  12 | codex  |        1 |   1 |        7 |   5 |   0 |       16.2 |    9.2 |    39.9% | $0.41 |    $0.75 |     2.4 |
|  13 | codex  |        4 |   3 |       10 |   7 |   1 |       19.7 |    9.7 |    42.7% | $0.45 |    $0.57 |     2.9 |
|  14 | codex  |        2 |   0 |       10 |   6 |   1 |       17.0 |    7.0 |    32.5% | $0.37 |    $0.61 |     2.3 |
|  15 | codex  |        2 |   0 |       10 |   6 |   0 |       24.0 |   14.0 |    29.2% | $0.39 |    $0.65 |     2.4 |
|  16 | codex  |        2 |   0 |       10 |   6 |   0 |       24.1 |   14.1 |    26.6% | $0.45 |    $0.69 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |        5 |        7.5 |    2.5 |    20.8% |       – |
| all sources    | Chao2     |        16 |       10 |       16.0 |   14.1 |    26.6% |       – |
| codex × claude | Chapman   |         – |       10 |       10.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                     | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Double-click group entry ignores the host's custom pickBest and uses the default best-hit picker, so it can enter a different group than the press selected | packages/editing/src/presets/select.ts:18                                 |     6 |     1 |      0 | low      |
| D2  | The standalone select tool binds a group exit action its preset never installs                                                                              | packages/editing/src/presets/tools.ts:23 (selectToolsOfferedPreset)       |     7 |     4 |      0 | medium   |
| D3  | Clicking out of an entered group in a secondary view tests the primary view's bounds                                                                        | packages/editing/src/presets/select.ts:26 (selectPreset.build)            |     7 |     1 |      0 | low      |
| D4  | The select preset honors a picker override that a tools takeover promises to ignore                                                                         | packages/editing/src/presets/select.ts:20 (selectPreset)                  |     8 |     3 |      0 | medium   |
| D5  | Group entry can choose a different group from the press that selected it                                                                                    | packages/editing/src/presets/select.ts:22 (selectPreset.build)            |     9 |     1 |      0 | medium   |
| D6  | A range click in a routed view can select nodes hidden in that view                                                                                         | packages/editing/src/presets/tools.ts:34 (selectToolsOfferedPreset.build) |    11 |     4 |      0 | medium   |
| D7  | Group entry can reuse a select press recorded before a tool switch, so a double-click acts on a stale press                                                 | packages/editing/src/presets/select.ts:18 (selectPreset.build)            |    12 |     5 |      0 | medium   |
| D8  | Insert can still write to the previous scene after a canvas switches documents                                                                              | packages/editing/src/presets/insert.ts:18 (insertPreset)                  |    13 |     1 |      0 | medium   |
| D9  | Marquee and lasso can use the previous scene or selection after a prop change                                                                               | packages/editing/src/presets/tools.ts:28 (selectToolsOfferedPreset)       |    13 |     1 |      0 | medium   |
| D10 | Pathfinder can resolve selected IDs against the previous document                                                                                           | packages/editing/src/presets/booleans.ts:9 (booleansPreset)               |    13 |     1 |      0 | medium   |
