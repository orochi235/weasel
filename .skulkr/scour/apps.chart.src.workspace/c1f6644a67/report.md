# apps.chart.src.workspace: saturation

Repeated blind reviews of the area `apps.chart.src.workspace` (11 files, 702 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.31. `skulkr scour report apps.chart.src.workspace` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.05 |    $1.05 |     2.0 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.52 |    $0.79 |     1.2 |
|   3 | claude |        0 |   0 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.22 |    $0.90 |     0.7 |
|   4 | claude |        0 |   0 |        2 |   2 |   0 |        2.8 |    0.8 |    60.0% | $0.32 |    $1.05 |     0.9 |
|   5 | claude |        0 |   0 |        2 |   2 |   0 |        2.8 |    0.8 |    66.7% | $0.62 |    $1.37 |     1.8 |
|   6 | claude |        0 |   0 |        2 |   2 |   0 |        2.8 |    0.8 |    71.4% | $0.46 |    $1.60 |     1.5 |
|   7 | claude |        1 |   1 |        3 |   3 |   0 |        5.6 |    2.6 |    85.7% | $0.87 |    $1.35 |     1.0 |
|   8 | claude |        1 |   0 |        3 |   2 |   1 |        3.4 |    0.4 |    43.8% | $0.89 |    $1.65 |     1.7 |
|   9 | codex  |        0 |   0 |        3 |   2 |   1 |        3.4 |    0.4 |    44.4% | $0.21 |    $1.72 |     0.1 |
|  10 | codex  |        1 |   0 |        3 |   1 |   2 |        3.2 |    0.2 |    13.8% | $0.22 |    $1.79 |     0.1 |
|  11 | codex  |        1 |   1 |        4 |   2 |   2 |        4.9 |    0.9 |    27.8% | $0.14 |    $1.38 |     0.1 |
|  12 | codex  |        6 |   6 |       10 |   8 |   2 |       24.7 |   14.7 |    63.8% | $0.50 |    $0.60 |     2.4 |
|  13 | codex  |        3 |   1 |       11 |   7 |   4 |       16.7 |    5.7 |    42.6% | $0.40 |    $0.58 |     1.6 |
|  14 | codex  |        6 |   2 |       13 |   7 |   4 |       18.7 |    5.7 |    30.6% | $0.47 |    $0.53 |     2.1 |
|  15 | codex  |        6 |   2 |       15 |   7 |   5 |       19.6 |    4.6 |    23.5% | $0.49 |    $0.49 |     2.0 |
|  16 | codex  |        7 |   1 |       16 |   6 |   6 |       18.8 |    2.8 |    15.6% | $0.64 |    $0.50 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       12 |       13.6 |    1.6 |     9.5% |       – |
| all sources    | Chao2     |        21 |       16 |       16.0 |   13.0 |    44.8% |       – |
| claude × codex | Chapman   |         – |       16 |       29.0 |   13.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                                                                        | first | claude | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | "Box participants" on the members of a labeled box throws away its label and colors                                                                      | apps/chart/src/SequenceEdits.tsx:88 (SequenceEdits, Box participants button)                                                 |     1 |      2 |     0 | low      |
| D2  | Sequence panel's open/closed start state is not recomputed when Undo reverses a New/Open/Import                                                          | apps/chart/src/ChartWorkspace.tsx:145 (ChartWorkspace, key={replaced} on SequencePanel); apps/chart/src/SequencePanel.tsx:63 |     2 |      1 |     0 | low      |
| D3  | Fragment picker silently refuses to retype a selected multi-section fragment to a single-section type but still changes the tool's default fragment type | apps/chart/src/SequencePanel.tsx:101 (SequencePanel, Fragment onSelectionChange)                                             |     7 |      1 |     1 | low      |
| D4  | A pending Open's file load is not invalidated by New, so the older load can replace the newly created chart when its read finishes                       | apps/chart/src/NewChartDialog.tsx:19 (NewChartDialog)                                                                        |    11 |      0 |     1 | –        |
| D5  | Pool drag previews use the generic container colors                                                                                                      | apps/chart/src/StencilPanel.tsx:37 (GroupPanel)                                                                              |    12 |      0 |     4 | low      |
| D6  | Auto layout treats shapes on separate pages as a single layout                                                                                           | apps/chart/src/autoLayout.ts:12 (autoLayout)                                                                                 |    12 |      0 |     5 | medium   |
| D7  | Auto layout remains enabled when the command has no work                                                                                                 | apps/chart/src/autoLayout.ts:19 (useAutoLayoutCommand)                                                                       |    12 |      0 |     2 | low      |
| D8  | Switching modes resets the chart's current page and zoom                                                                                                 | apps/chart/src/App.tsx:39 (Modes)                                                                                            |    12 |      0 |     2 | low      |
| D9  | Shapes on a visible neighboring page snap to the shown page's grid                                                                                       | apps/chart/src/ChartWorkspace.tsx:112 (ChartWorkspace)                                                                       |    12 |      0 |     1 | medium   |
| D10 | Redoing a document replacement skips the replacement view reset                                                                                          | apps/chart/src/ChartWorkspace.tsx:105 (ChartWorkspace)                                                                       |    12 |      0 |     2 | medium   |
| D11 | Fragment picker silently rejects options it offers                                                                                                       | apps/chart/src/SequencePanel.tsx:102 (SequencePanel)                                                                         |    13 |      0 |     4 | low      |
| D12 | Removing a stencil group can leave its insertion tool active                                                                                             | apps/chart/src/StencilPanel.tsx:60 (StencilPanel)                                                                            |    14 |      0 |     3 | medium   |
| D13 | Sequence pickers silently skip selected parts from other sequences                                                                                       | apps/chart/src/SequencePanel.tsx:62 (SequencePanel)                                                                          |    14 |      0 |     1 | medium   |
| D14 | One Delete command can require several undos                                                                                                             | apps/chart/src/ChartWorkspace.tsx:44 (ACTIONS)                                                                               |    15 |      0 |     1 | medium   |
| D15 | Deleting a selected plot mark leaves its data behind                                                                                                     | apps/chart/src/ChartWorkspace.tsx:44 (ACTIONS)                                                                               |    15 |      0 |     2 | medium   |
| D16 | Formatting accepted by the text editor disappears from compiled labels                                                                                   | apps/chart/src/ChartWorkspace.tsx:121 (ChartWorkspace)                                                                       |    16 |      0 |     1 | medium   |
