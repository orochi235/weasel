# apps.guide-stoat.src.steps.46-chart_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.46-chart_2` (18 files, 1629 lines) at the frozen commit
`966edb3074`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D20 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report apps.guide-stoat.src.steps.46-chart_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.31 |    $0.04 |     1.9 |
|   2 | codex  |        6 |   4 |       11 |   9 |   2 |       21.1 |   10.1 |    47.9% | $0.37 |    $0.06 |     1.7 |
|   3 | codex  |        9 |   3 |       14 |   7 |   6 |       16.7 |    2.7 |    17.1% | $0.38 |    $0.08 |     1.6 |
|   4 | codex  |        7 |   0 |       14 |   5 |   4 |       16.3 |    2.3 |    11.2% | $0.42 |    $0.11 |     1.5 |
|   5 | codex  |        6 |   0 |       14 |   3 |   6 |       14.6 |    0.6 |     4.3% | $0.38 |    $0.13 |     1.5 |
|   6 | codex  |        7 |   7 |       21 |  10 |   6 |       27.9 |    6.9 |    19.2% | $0.70 |    $0.12 |     3.3 |
|   7 | codex  |       10 |   5 |       26 |  11 |  10 |       31.2 |    5.2 |    16.6% | $0.73 |    $0.13 |     4.0 |
|   8 | codex  |        6 |   4 |       30 |  14 |  10 |       38.6 |    8.6 |    20.4% | $0.90 |    $0.14 |     4.4 |
|   9 | codex  |        4 |   1 |       31 |  14 |  10 |       39.7 |    8.7 |    19.5% | $0.55 |    $0.15 |     2.8 |
|  10 | codex  |        8 |   4 |       35 |  18 |   8 |       53.2 |   18.2 |    23.7% | $0.58 |    $0.15 |     3.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       21 |       66.0 |   45.0 |    41.4% |       – |
| all sources | Chao2     |        10 |       35 |       10.0 |   18.2 |    23.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                    | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | Links reverse direction when two boxes overlap without covering each other's centers                       | apps/guide-stoat/src/steps/46-chart/link.ts:30 (endsOf)                  |     1 |     5 | medium   |
| D2  | Add box stays enabled for a locked lane and throws when invoked                                            | apps/guide-stoat/src/steps/46-chart/edits.ts:32 (canAddBox)              |     1 |     4 | medium   |
| D3  | Duplicate can put a fifth box into a four-slot lane                                                        | apps/guide-stoat/src/steps/46-chart/lane.ts:18 (LaneDrops)               |     1 |     2 | medium   |
| D4  | Recolor fails for every box when a single box is locked                                                    | apps/guide-stoat/src/steps/46-chart/edits.ts:59 (recolor)                |     1 |     3 | medium   |
| D5  | Start's color slider still accepts input when its edit cannot run                                          | apps/guide-stoat/src/steps/46-chart/toolbars.tsx:89 (HistoryBar)         |     1 |     4 | medium   |
| D6  | The color slider reports blue for a Start box filled with a different paint                                | apps/guide-stoat/src/steps/46-chart/toolbars.tsx:90 (HistoryBar)         |     1 |     2 | low      |
| D7  | A pending Open can overwrite a newer document                                                              | apps/guide-stoat/src/steps/46-chart/file.ts:30 (openFromFile)            |     1 |     2 | medium   |
| D8  | A click with a snap modifier leaves the connection handle's exclusive claim unhandled                      | apps/guide-stoat/src/steps/46-chart/connect.ts:120 (connectContribution) |     2 |     4 | low      |
| D9  | Zooming out brings a disabled box outline back as a solid block                                            | apps/guide-stoat/src/steps/46-chart/drawBox.ts:113 (BOX_PAINTER)         |     2 |     1 | low      |
| D10 | Deleting an earlier added box makes the next added box reuse an existing label                             | apps/guide-stoat/src/steps/46-chart/edits.ts:43 (addBox)                 |     2 |     2 | low      |
| D11 | The Paint command drops the fill's alpha when changing its color                                           | apps/guide-stoat/src/steps/46-chart/paint.ts:47 (paintAction)            |     2 |     1 | low      |
| D12 | Canceling a color drag replaces a custom fill with the first swatch instead of restoring the original fill | apps/guide-stoat/src/steps/46-chart/toolbars.tsx:103 (HistoryBar)        |     3 |     2 | medium   |
| D13 | A link aimed at a rounded corner stops outside the box                                                     | apps/guide-stoat/src/steps/46-chart/link.ts:24 (edgeToward)              |     3 |     1 | low      |
| D14 | Open accepts a generic snapshot with invalid Stoat box data                                                | apps/guide-stoat/src/steps/46-chart/file.ts:35 (openFromFile)            |     3 |     2 | medium   |
| D15 | Connection snapping can pull a drop off the box under the pointer                                          | apps/guide-stoat/src/steps/46-chart/connect.ts:75 (connectAction)        |     6 |     4 | medium   |
| D16 | Shift fails to constrain the connection drag                                                               | apps/guide-stoat/src/steps/46-chart/connect.ts:73 (connectAction)        |     6 |     3 | medium   |
| D17 | Grouping boxes in a lane bypasses its four-box limit                                                       | apps/guide-stoat/src/steps/46-chart/lane.ts:12 (LANE_LAYOUT)             |     6 |     1 | medium   |
| D18 | The Paint context row depends on which member of a mixed selection is clicked                              | apps/guide-stoat/src/steps/46-chart/menus.ts:26 (CONTEXT_MENUS)          |     6 |     1 | low      |
| D19 | Resizing a box leaves its label at the original size                                                       | apps/guide-stoat/src/steps/46-chart/document.ts:50 (label)               |     6 |     1 | medium   |
| D20 | Export can download a renamed page under its old name                                                      | apps/guide-stoat/src/steps/46-chart/exporting.ts:67 (exportBoxes)        |     6 |     5 | low      |
| D21 | A link misses the outline of a box skewed by a resize                                                      | apps/guide-stoat/src/steps/46-chart/link.ts:31 (edgeToward)              |     6 |     2 | medium   |
| D22 | A connector drag can attach to a replacement box that has the source's ID                                  | apps/guide-stoat/src/steps/46-chart/connect.ts:91 (connectAction)        |     7 |     3 | medium   |
| D23 | A link's derived pose falls back to the origin when the connected boxes overlap                            | apps/guide-stoat/src/steps/46-chart/link.ts:62 (linkPose)                |     7 |     1 | low      |
| D24 | The low-detail painter can erase a filled box that has a transparent outline                               | apps/guide-stoat/src/steps/46-chart/drawBox.ts:74 (BOX_PAINTER)          |     7 |     1 | medium   |
| D25 | Add box can insert into a hidden lane                                                                      | apps/guide-stoat/src/steps/46-chart/edits.ts:36 (laneOf)                 |     7 |     1 | medium   |
| D26 | New can be overwritten by an earlier Open whose picker has yet to settle                                   | apps/guide-stoat/src/steps/46-chart/file.ts:43 (openFromFile)            |     7 |     1 | medium   |
| D27 | The overview's Add chart context action can insert on the wrong page                                       | apps/guide-stoat/src/steps/46-chart/menus.ts:38 (CONTEXT_MENUS)          |     8 |     1 | medium   |
| D28 | Opening a Chapter 23 file silently loses its visible links                                                 | apps/guide-stoat/src/steps/46-chart/file.ts:50 (openFromFile)            |     8 |     1 | medium   |
| D29 | A tall box dropped into the lane covers the lane's title                                                   | apps/guide-stoat/src/steps/46-chart/lane.ts:13 (LANE_LAYOUT)             |     8 |     1 | low      |
| D30 | Rounded box corners are picked as though they were filled                                                  | apps/guide-stoat/src/steps/46-chart/drawBox.ts:39 (BOX_PAINTER)          |     8 |     2 | low      |
| D31 | Low-detail boxes opt out of off-screen culling                                                             | apps/guide-stoat/src/steps/46-chart/drawBox.ts:68 (BOX_PAINTER)          |     9 |     1 | medium   |
| D32 | Connection snapping can advertise a center whose box the release cannot pick                               | apps/guide-stoat/src/steps/46-chart/connect.ts:75 (connectAction)        |    10 |     1 | medium   |
| D33 | Releasing over the source box can connect it to a box underneath                                           | apps/guide-stoat/src/steps/46-chart/connect.ts:63 (connectAction)        |    10 |     1 | medium   |
| D34 | A connection release can throw when its follower parent is locked                                          | apps/guide-stoat/src/steps/46-chart/connect.ts:25 (addLink)              |    10 |     1 | medium   |
| D35 | Removing a box from a previously oversized lane can swap the remaining boxes                               | apps/guide-stoat/src/steps/46-chart/lane.ts:13 (LANE_LAYOUT)             |    10 |     1 | low      |
