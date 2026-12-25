# labkit.controls.panel: saturation

Repeated blind reviews of the area `labkit.controls.panel` (4 files, 1053 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr scour report labkit.controls.panel` rewrites this file from the ledger.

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
|   6 | codex  |        1 |   1 |        4 |   2 |   1 |        4.4 |    0.4 |    23.8% | $0.14 |    $0.81 |     0.1 |
|   7 | codex  |        6 |   5 |        9 |   6 |   2 |       16.7 |    7.7 |    41.5% | $0.34 |    $0.40 |     1.4 |
|   8 | codex  |        6 |   1 |       10 |   3 |   5 |       10.8 |    0.8 |    10.7% | $0.32 |    $0.39 |     1.3 |
|   9 | codex  |        6 |   2 |       12 |   5 |   2 |       17.6 |    5.6 |    18.2% | $0.30 |    $0.35 |     1.0 |
|  10 | codex  |        6 |   1 |       13 |   4 |   4 |       14.8 |    1.8 |    10.6% | $0.31 |    $0.35 |     1.0 |
|  11 | codex  |        4 |   0 |       13 |   3 |   5 |       13.8 |    0.8 |     6.4% | $0.29 |    $0.37 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       10 |       10.4 |    0.4 |     3.8% |       – |
| all sources    | Chao2     |        12 |       13 |       11.0 |   30.0 |    69.8% |       – |
| claude × codex | Chapman   |         – |       13 |       43.0 |   30.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                          | where                                                                                                                             | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Removing an open matrix cell's row or column from props leaves its editor open and able to write the removed cell's setting                                     | packages/labkit/src/controls/ControlMatrix.tsx:122                                                                                |     1 |      3 |     0 | medium   |
| D2  | Matrix field choices are read from the panel's own schema even when rows are aliases into `over`, so aliased rows offer the wrong fields                        | packages/labkit/src/controls/ControlPanel.tsx:200 (PanelBody); packages/labkit/src/controls/ControlMatrix.tsx:113 (ControlMatrix) |     1 |      1 |     0 | low      |
| D3  | ControlPanel's whole-panel fold ignores `collapsed['']` and `onCollapse`, unlike every other fold                                                               | packages/labkit/src/controls/ControlPanel.tsx:282 (PanelBody, `panelFolds`)                                                       |     2 |      2 |     0 | low      |
| D4  | The matrix resolves an open editor against schema visibility without checking whether its row and column are still rendered, so the editor can outlive its cell | ControlMatrix (labkit.controls_2)                                                                                                 |     6 |      0 |     4 | medium   |
| D5  | Reordering columns leaves the open editor's inheritance controls stale                                                                                          | packages/labkit/src/controls/ControlMatrix.tsx:128 (ControlMatrix)                                                                |     7 |      0 |     5 | medium   |
| D6  | Untitled panels lose the reset for root fragment groups                                                                                                         | packages/labkit/src/controls/ControlPanel.tsx:322 (PanelBody)                                                                     |     7 |      0 |     5 | medium   |
| D7  | One-up packing still puts color rows side by side                                                                                                               | packages/labkit/src/controls/ControlPanel.tsx:73 (ControlPanelProps)                                                              |     7 |      0 |     1 | low      |
| D8  | The single-column grid overflows a container narrower than its column minimum                                                                                   | packages/labkit/src/controls/ControlPanel.less:12 (.lk-control-panel)                                                             |     7 |      0 |     5 | low      |
| D9  | The vector renderer story gives its coordinate inputs no distinct accessible names                                                                              | packages/labkit/src/controls/ControlPanel.stories.tsx:149 (CustomControl)                                                         |     7 |      0 |     2 | low      |
| D10 | A null title moves the matrix column headers into a header that has no title                                                                                    | packages/labkit/src/controls/ControlMatrix.tsx:148 (ControlMatrix)                                                                |     8 |      0 |     2 | low      |
| D11 | The custom-control story's inputs ignore the panel's held state, so they still allow edits while the panel is held                                              | packages/labkit/src/controls/ControlPanel.stories.tsx:146 (CustomControl)                                                         |     9 |      0 |     2 | low      |
| D12 | Clearing an Offset input in the custom-control story immediately writes zero instead of leaving the value alone until a number is entered                       | packages/labkit/src/controls/ControlPanel.stories.tsx:153 (CustomControl)                                                         |     9 |      0 |     1 | low      |
| D13 | Folding a matrix body leaves its portaled cell editor open                                                                                                      | packages/labkit/src/controls/ControlMatrix.tsx:128 (ControlMatrix)                                                                |    10 |      0 |     2 | medium   |
