# diagram.containers: saturation

Repeated blind reviews of the area `diagram.containers` (12 files, 1447 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D19 has been found 6 times, so it goes to a spot fix first. The next defect should cost about $1.10. `skulkr scour report diagram.containers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $1.39 |    $0.52 |     3.6 |
|   3 | claude |        3 |   3 |        6 |   6 |   0 |       16.0 |   10.0 |    83.3% | $1.80 |    $0.56 |     4.4 |
|   4 | claude |        2 |   2 |        8 |   7 |   1 |       15.9 |    7.9 |    71.0% | $0.91 |    $0.53 |     3.2 |
|   5 | claude |        2 |   1 |        9 |   7 |   2 |       18.8 |    9.8 |    55.7% | $1.15 |    $0.60 |     3.9 |
|   6 | claude |        1 |   0 |        9 |   7 |   1 |       17.8 |    8.8 |    55.2% | $0.86 |    $0.70 |     3.3 |
|   7 | claude |        0 |   0 |        9 |   7 |   1 |       18.0 |    9.0 |    55.7% | $1.13 |    $0.82 |     4.6 |
|   8 | claude |        2 |   1 |       10 |   8 |   1 |       22.3 |   12.3 |    55.2% | $1.34 |    $0.87 |     3.0 |
|   9 | claude |        2 |   2 |       12 |  10 |   1 |       32.0 |   20.0 |    61.0% | $1.27 |    $0.83 |     4.1 |
|  10 | claude |        3 |   2 |       14 |  12 |   0 |       73.4 |   59.4 |    61.9% | $0.79 |    $0.77 |     2.7 |
|  11 | claude |        1 |   0 |       14 |  12 |   0 |       74.0 |   60.0 |    58.9% | $0.79 |    $0.83 |     3.0 |
|  12 | claude |        1 |   0 |       14 |  11 |   1 |       39.2 |   25.2 |    51.5% | $0.98 |    $0.90 |     3.5 |
|  13 | claude |        3 |   2 |       16 |  13 |   1 |       52.0 |   36.0 |    53.5% | $1.31 |    $0.87 |     4.1 |
|  14 | claude |        1 |   0 |       16 |  12 |   2 |       49.4 |   33.4 |    46.8% | $1.42 |    $0.96 |     3.9 |
|  15 | claude |        2 |   1 |       17 |  12 |   3 |       39.4 |   22.4 |    42.9% | $1.05 |    $0.96 |     3.8 |
|  16 | claude |        2 |   1 |       18 |  13 |   2 |       57.6 |   39.6 |    43.9% | $1.58 |    $1.00 |     6.0 |
|  17 | claude |        1 |   0 |       18 |  13 |   2 |       57.8 |   39.8 |    42.5% | $1.04 |    $1.05 |     4.0 |
|  18 | claude |        0 |   0 |       18 |  13 |   2 |       57.9 |   39.9 |    42.6% | $1.47 |    $1.14 |     5.0 |
|  19 | claude |        3 |   3 |       21 |  16 |   2 |       81.6 |   60.6 |    47.8% | $1.31 |    $1.04 |     6.0 |
|  20 | claude |        1 |   0 |       21 |  15 |   3 |       56.6 |   35.6 |    43.2% | $0.71 |    $1.07 |     2.7 |
|  21 | claude |        2 |   0 |       21 |  15 |   2 |       74.6 |   53.6 |    42.3% | $0.74 |    $1.10 |     2.7 |
|  22 | claude |        2 |   0 |       21 |  14 |   3 |       52.2 |   31.2 |    37.1% | $1.12 |    $1.16 |     2.6 |
|  23 | claude |        2 |   0 |       21 |  14 |   3 |       52.2 |   31.2 |    36.1% | $0.66 |    $1.19 |     2.1 |
|  24 | codex  |        1 |   0 |       21 |  14 |   3 |       52.3 |   31.3 |    35.2% | $0.14 |    $1.20 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         6 |        4 |        6.5 |    2.5 |    31.3% |       – |
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources    | Chao2     |        24 |       21 |       24.0 |   31.3 |    35.2% |       – |
| codex × claude | Chapman   |         – |       21 |       39.0 |   18.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                | where                                                                                                                                          | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Lane stack layout leaves a non-last lane below the lane minimum, clamping only the last lane                                                                          | packages/diagram/src/containers/laneStack.ts:92                                                                                                |     1 |     1 |      0 | low      |
| D2  | Negative header depth expands the drop body past the container, accepting drops outside it                                                                            | packages/diagram/src/containers/trait.ts:75                                                                                                    |     1 |     1 |      0 | low      |
| D3  | Release members with a custom commitRelease writes one history entry per region instead of one for the whole command                                                  | packages/diagram/src/containers/containerActions.ts:243 (createReleaseMembersAction, run)                                                      |     2 |     0 |      5 | low      |
| D4  | An insert's drop-parent walk skips the whole subtree of a node hidden only by its own layer                                                                           | packages/diagram/src/containers/canDropInto.ts:94 (diagramDropParentAt)                                                                        |     3 |     0 |      1 | low      |
| D5  | A lane smaller than MIN_LANE_SIZE jumps to the minimum on the first move of a boundary drag and can't keep its size                                                   | packages/diagram/src/containers/containerActions.ts:174 (createLaneResizeAction start / sizeAt)                                                |     3 |     0 |      5 | low      |
| D6  | addLane with an index appends at the end when that lane's place can't be read back                                                                                    | packages/diagram/src/containers/containerStencils.ts:160 (addLane)                                                                             |     3 |     0 |      1 | low      |
| D7  | A new pool with more lanes than fit is inserted smaller than the lanes it holds                                                                                       | packages/diagram/src/containers/regionSpecs.ts:103 (firstLanes), packages/diagram/src/containers/containerStencils.ts:55 (containerBuild)      |     4 |     0 |      1 | low      |
| D8  | Release members with commitRelease passes a later commit member ids that an earlier region's commit already removed                                                   | packages/diagram/src/containers/containerActions.ts:246 (createReleaseMembersAction run)                                                       |     4 |     0 |      1 | low      |
| D9  | A drag whose selection includes a connector or label is refused entry to every container, so its shapes cannot be dropped in                                          | packages/diagram/src/containers/canDropInto.ts:38 (diagramCanDropInto, `allowed`)                                                              |     5 |     0 |      1 | medium   |
| D10 | releasedFrom treats any child of a pool as a lane, so releasing a non-lane region directly under a pool checks the wrong lanes and places members outside the pool    | packages/diagram/src/containers/containerStencils.ts:181 (releasedFrom), :199 (releasePlan)                                                    |     8 |     0 |      2 | medium   |
| D11 | Release members moves members into another container without checking canDropInto / canReparent                                                                       | packages/diagram/src/containers/containerStencils.ts:188 (releasePlan)                                                                         |     9 |     0 |      2 | medium   |
| D12 | laneStack's rest step grows the pool by rounding error, so the layout reports new bounds for a pool that already fits                                                 | packages/diagram/src/containers/laneStack.ts:131-136 (laneStackLayout, rest)                                                                   |     9 |     0 |      1 | low      |
| D13 | Removing a pool's last lane collapses the pool to MIN_LANE_SIZE along its stack                                                                                       | packages/diagram/src/containers/laneStack.ts:105 (laneStackLayout `resized`, used by `depart`)                                                 |    10 |     0 |      1 | low      |
| D14 | addLane's default title can repeat an existing lane's title                                                                                                           | packages/diagram/src/containers/containerStencils.ts:174 (addLane)                                                                             |    10 |     0 |      3 | low      |
| D15 | A pool whose trait has no header gets a different header depth from each path that asks for it, so the lane resize frame and title placement disagree                 | packages/diagram/src/containers/containerActions.ts:107 (laneResizeFrame, placeTitle)                                                          |    13 |     0 |      2 | low      |
| D16 | diagramDropParentAt calls the scene composition's compose method detached from its object, which loses `this`                                                         | packages/diagram/src/containers/canDropInto.ts:84 (diagramDropParentAt)                                                                        |    13 |     0 |      1 | low      |
| D17 | A pool refuses a drop of a non-lane node it already holds, so dragging that node within its pool moves it out of the pool                                             | packages/diagram/src/containers/canDropInto.ts:39-43 (diagramCanDropInto, allowed)                                                             |    15 |     0 |      1 | low      |
| D18 | Lane resize's lock check skips the earlier lanes that the pool's layout restacks after the commit                                                                     | packages/diagram/src/containers/laneBoundaryLayer.ts:85 (laneResizeLocked)                                                                     |    16 |     0 |      1 | low      |
| D19 | Header double-click and the insert drop parent read only the trait's header, not regionHeaderOf, so a region headed by its layout answers differently from its layout | packages/diagram/src/containers/containerTitle.ts:31 (regionHeaderAt); packages/diagram/src/containers/canDropInto.ts:95 (diagramDropParentAt) |    19 |     1 |      5 | medium   |
| D20 | addLane on a pool with no lanes shrinks the pool to the new lane's 120 units                                                                                          | packages/diagram/src/containers/containerStencils.ts:148 (addLane); packages/diagram/src/containers/laneStack.ts:105 (resized)                 |    19 |     0 |      1 | low      |
| D21 | restackLocked sizes kept lanes unclamped while the pool's layout clamps them to MIN_LANE_SIZE                                                                         | packages/diagram/src/containers/containerStencils.ts:121 (restackLocked)                                                                       |    19 |     0 |      1 | low      |
