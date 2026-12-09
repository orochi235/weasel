# labkit.controls.panel: saturation

Repeated blind reviews of the area `labkit.controls.panel` (4 files, 1053 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $3.52. `skulkr scour report labkit.controls.panel` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.95 |    $0.47 |     1.6 |
|   2 | claude |        2 |   1 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.81 |    $0.58 |     1.9 |
|   3 | claude |        1 |   0 |        3 |   2 |   0 |        3.7 |    0.7 |    20.0% | $0.46 |    $0.74 |     1.1 |
|   4 | claude |        1 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |    10.0% | $0.66 |    $0.96 |     1.7 |
|   5 | claude |        0 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |    11.1% | $0.23 |    $1.04 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude      | Chao2     |         5 |        3 |        3.0 |    0.0 |    11.1% |       – |
| all sources | Chao2     |         6 |        3 |        5.0 |    0.0 |    10.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                                                             | first | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Removing an open matrix cell's row or column from props leaves its editor open and able to write the removed cell's setting              | packages/labkit/src/controls/ControlMatrix.tsx:122                                                                                |     1 |      3 | medium   |
| D2  | Matrix field choices are read from the panel's own schema even when rows are aliases into `over`, so aliased rows offer the wrong fields | packages/labkit/src/controls/ControlPanel.tsx:200 (PanelBody); packages/labkit/src/controls/ControlMatrix.tsx:113 (ControlMatrix) |     1 |      1 | low      |
| D3  | ControlPanel's whole-panel fold ignores `collapsed['']` and `onCollapse`, unlike every other fold                                        | packages/labkit/src/controls/ControlPanel.tsx:282 (PanelBody, `panelFolds`)                                                       |     2 |      2 | low      |
