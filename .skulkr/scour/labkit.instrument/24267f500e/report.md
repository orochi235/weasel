# labkit.instrument: saturation

Repeated blind reviews of the area `labkit.instrument` (10 files, 864 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.73. `skulkr scour report labkit.instrument` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |
|   2 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.60 |    $0.82 |     1.3 |
|   3 | claude |        2 |   2 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.57 |    $0.47 |     1.4 |
|   4 | claude |        0 |   0 |        3 |   3 |   0 |        5.3 |    2.3 |    75.0% | $0.29 |    $0.56 |     1.1 |
|   5 | claude |        0 |   0 |        3 |   3 |   0 |        5.4 |    2.4 |    80.0% | $0.77 |    $0.82 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| claude         | Chao2     |         4 |        2 |        2.8 |    0.8 |    60.0% |       – |
| all sources    | Chao2     |         6 |        4 |        5.0 |    5.0 |    88.2% |       – |
| codex × claude | Chapman   |         – |        3 |        5.0 |    2.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                                     | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Queued setState updaters in drive and begin fold items from a canceled or superseded run because they never re-check the run token               | packages/labkit/src/job/useJob.ts:64 (drive)                                              |     – |     0 |      0 | medium   |
| D2  | Replacing a capability with the same key and epoch leaves the run active, and its old iterator's items are folded by the new capability's onItem | packages/labkit/src/job/useJob.ts:62                                                      |     1 |     1 |      0 | medium   |
| D3  | JobCapability.key doc says a keyless job runs only on start(), but an auto job without a key starts on mount and on every trial restart          | packages/labkit/src/job/types.ts:22 (JobCapability.key)                                   |     3 |     0 |      1 | low      |
| D4  | A begin whose updater the trial's setter never runs leaves the job running forever and retries on every layout effect                            | packages/labkit/src/job/useJob.ts:90-109 (beginThenLaunch), 179-181 (layout-effect retry) |     3 |     0 |      1 | low      |
