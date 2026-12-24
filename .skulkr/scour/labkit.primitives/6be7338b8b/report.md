# labkit.primitives: saturation

Repeated blind reviews of the area `labkit.primitives` (10 files, 612 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.29. `skulkr scour report labkit.primitives` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $1.09 |    $0.42 |     2.5 |
|   3 | claude |        3 |   1 |        4 |   2 |   2 |        4.7 |    0.7 |    16.7% | $0.61 |    $0.47 |     1.5 |
|   4 | claude |        3 |   1 |        5 |   3 |   0 |        7.3 |    2.3 |    25.0% | $0.80 |    $0.53 |     1.9 |
|   5 | claude |        4 |   1 |        6 |   2 |   2 |        6.8 |    0.8 |    10.3% | $0.69 |    $0.56 |     1.8 |
|   6 | codex  |        1 |   1 |        7 |   3 |   2 |        8.9 |    1.9 |    16.9% | $0.14 |    $0.50 |     0.2 |
|   7 | codex  |        8 |   8 |       15 |  11 |   2 |       40.9 |   25.9 |    47.1% | $0.35 |    $0.26 |     2.1 |
|   8 | codex  |        6 |   1 |       16 |   7 |   7 |       19.1 |    3.1 |    19.4% | $0.27 |    $0.26 |     1.5 |
|   9 | codex  |        7 |   1 |       17 |   7 |   3 |       24.3 |    7.3 |    18.1% | $0.28 |    $0.26 |     1.3 |
|  10 | codex  |        6 |   1 |       18 |   8 |   2 |       32.4 |   14.4 |    18.5% | $0.28 |    $0.26 |     1.4 |
|  11 | codex  |        7 |   0 |       18 |   5 |   5 |       20.3 |    2.3 |     8.7% | $0.30 |    $0.28 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       12 |       13.3 |    1.3 |     6.1% |       – |
| all sources    | Chao2     |        11 |       18 |       11.0 |   30.0 |    62.5% |       – |
| codex × claude | Chapman   |         – |       18 |       48.0 |   30.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                      | where                                                                                 | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A succeeded job with no total stays an indeterminate progressbar (no aria-valuenow, no success status) while the visible bar is full                                        | packages/labkit/src/primitives/JobProgress.tsx:36                                     |     1 |     1 |      1 | medium   |
| D2  | Split's floors are measured from the parent's whole content box rather than the zone's, so a Split beside a sibling or with its own padding overflows instead of giving way | packages/labkit/src/primitives/splitFloors.ts:47 (useZoneWidth / frameRef)            |     2 |     0 |      3 | medium   |
| D3  | PersistedFloatingPanel ignores a change to `anchor` until something is dragged, unlike FloatingPanel which follows it                                                       | packages/labkit/src/primitives/PersistedFloatingPanel.tsx:24 (PersistedFloatingPanel) |     2 |     0 |      4 | low      |
| D4  | JobProgress's count has no width sizer while indeterminate, so the failures, error and Cancel button shift as the count gains a digit                                       | packages/labkit/src/primitives/JobProgress.tsx:56 (JobProgress)                       |     3 |     0 |      2 | medium   |
| D5  | When the job passes a total that was revised down, the count still shows `/ total`, which disagrees with the bar and the aria range                                         | packages/labkit/src/primitives/JobProgress.tsx:52 (JobProgress)                       |     4 |     0 |      1 | low      |
| D6  | Split treats a false/undefined sidebar as present, rendering an empty pane and seam                                                                                         | packages/labkit/src/primitives/Split.tsx:145 (Split, hasSidebar = sidebar !== null)   |     5 |     0 |      1 | medium   |
| D7  | JobProgress puts per-item failure reasons only in the native title of a non-focusable span, so keyboard and touch users cannot read which errors occurred                   | packages/labkit/src/primitives/JobProgress.tsx:62 (JobProgress)                       |     6 |     1 |      0 | low      |
| D8  | A reported total of zero makes a running job look indeterminate                                                                                                             | packages/labkit/src/primitives/JobProgress.tsx:24 (JobProgress)                       |     7 |     5 |      0 | low      |
| D9  | Long job errors are hard-clipped instead of ellipsized                                                                                                                      | packages/labkit/src/primitives/JobProgress.less:46 (.lk-job__error)                   |     7 |     3 |      0 | low      |
| D10 | A new persistence key can inherit a drag from the previous key                                                                                                              | packages/labkit/src/primitives/PersistedFloatingPanel.tsx:26 (PersistedFloatingPanel) |     7 |     5 |      0 | medium   |
| D11 | Empty sidebar lists leave a pane and separator on screen                                                                                                                    | packages/labkit/src/primitives/Split.tsx:73 (rendersSomething)                        |     7 |     5 |      0 | medium   |
| D12 | A measured zero-width strip restores both positive pane floors                                                                                                              | packages/labkit/src/primitives/splitFloors.ts:39 (laidOut)                            |     7 |     5 |      0 | medium   |
| D13 | The first split measurement subtracts the host border twice                                                                                                                 | packages/labkit/src/primitives/splitFloors.ts:36 (contentWidth)                       |     7 |     3 |      0 | low      |
| D14 | Split keyboard focus disappears in forced colors                                                                                                                            | packages/labkit/src/primitives/Split.less:23 (.windease-affordance-hit:focus-visible) |     7 |     1 |      0 | medium   |
| D15 | A determinate job with a blank exception message loses its failure indicator                                                                                                | packages/labkit/src/primitives/JobProgress.tsx:79 (JobProgress)                       |     7 |     2 |      0 | medium   |
| D16 | Changing the strip's padding leaves a stale parent width cap                                                                                                                | packages/labkit/src/primitives/splitFloors.ts:75 (useZoneWidth)                       |     8 |     2 |      0 | medium   |
| D17 | Split's stylesheet removes the focus outline from resize affordances that do not belong to a Split                                                                          | packages/labkit/src/primitives/Split.less:23 (.windease-affordance-hit:focus-visible) |     9 |     2 |      0 | medium   |
| D18 | A failed job with a known total leaves the progressbar announcing only a percentage, with no failure status                                                                 | packages/labkit/src/primitives/JobProgress.tsx:32 (JobProgress)                       |    10 |     1 |      0 | low      |
