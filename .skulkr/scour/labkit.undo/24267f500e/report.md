# labkit.undo: saturation

Repeated blind reviews of the area `labkit.undo` (23 files, 1245 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.45. `skulkr scour report labkit.undo` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.94 |    $0.47 |     1.6 |
|   2 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.77 |    $0.85 |     1.0 |
|   3 | claude |        2 |   0 |        2 |   0 |   1 |        2.0 |    0.0 |     0.0% | $0.45 |    $1.08 |     1.1 |
|   4 | claude |        3 |   1 |        3 |   1 |   0 |        3.0 |    0.0 |     0.0% | $0.56 |    $0.91 |     1.2 |
|   5 | claude |        2 |   1 |        4 |   2 |   0 |        4.8 |    0.8 |    13.3% | $1.06 |    $0.95 |     1.7 |
|   6 | claude |        1 |   0 |        4 |   2 |   0 |        4.8 |    0.8 |    13.0% | $1.06 |    $1.21 |     2.1 |
|   7 | claude |        0 |   0 |        4 |   2 |   0 |        4.9 |    0.9 |    13.6% | $0.95 |    $1.45 |     2.0 |
|   8 | claude |        1 |   0 |        4 |   2 |   0 |        4.9 |    0.9 |    13.0% | $0.48 |    $1.57 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         3 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         9 |        6 |        8.0 |    5.3 |    26.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                | first | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|-------:|----------|
| D1  | Stamp pruning drops timestamps for entries on retained, reopenable history branches, so stampOf falls back to the rounded history timestamp | packages/labkit/src/undo/historyStamps.ts:20                         |     – |      0 | medium   |
| D2  | Page switcher produces dotted clean paths (report.v2) that the dev/preview middleware rejects, so the page isn't served                     | packages/labkit/src/vite/labRoutes.ts:44                             |     – |      0 | low      |
| D3  | A re-offered camera leaves the guides' target stale or null, because the withdraw updater runs after the new offer's synchronous write      | packages/labkit/src/rulers/trialGuides.ts:93 (useTrialGuides, offer) |     1 |      5 | high     |
| D4  | When the rulers option is written inline, the rulers are rebuilt and offered again on every render                                          | packages/labkit/src/rulers/useTrialRulers.ts:25 (useOfferedRulers)   |     1 |      5 | medium   |
| D5  | stateOp keeps `before` by reference, so a value mutated in place after the snapshot undoes to the mutated value instead of the original     | packages/labkit/src/undo/stateOp.ts:13 (stateOp)                     |     4 |      1 | low      |
| D6  | A stateOp whose value reads back as undefined after the change never redoes                                                                 | packages/labkit/src/undo/stateOp.ts:16 (stateOp)                     |     5 |      1 | low      |
