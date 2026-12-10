# labkit.primitives: saturation

Repeated blind reviews of the area `labkit.primitives` (10 files, 612 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (10.3%). The next defect should cost about $2.08. `skulkr scour report labkit.primitives` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        6 |        7.1 |    1.1 |    20.5% |       – |
| all sources    | Chao2     |         5 |        6 |        5.0 |    0.8 |    10.3% |       – |
| codex × claude | Chapman   |         – |        6 |        6.0 |    0.0 |        – |       1 |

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
