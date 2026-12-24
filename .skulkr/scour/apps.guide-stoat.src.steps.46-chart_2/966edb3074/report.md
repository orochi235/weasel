# apps.guide-stoat.src.steps.46-chart_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.46-chart_2` (27 files, 1629 lines) at the frozen commit
`966edb3074`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr scour report apps.guide-stoat.src.steps.46-chart_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       14.6 |    0.6 |     4.3% |       – |
| all sources | Chao2     |         5 |       14 |        5.0 |    0.6 |     4.3% |       – |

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
