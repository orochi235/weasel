# measure: saturation

Repeated blind reviews of the area `measure` (22 files, 1250 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report measure` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | claude |        2 |   1 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.97 |    $0.38 |     1.4 |
|   3 | claude |        3 |   1 |        4 |   2 |   1 |        4.3 |    0.3 |    19.0% | $0.71 |    $0.46 |     1.8 |
|   4 | claude |        4 |   3 |        7 |   5 |   1 |       10.8 |    3.8 |    40.1% | $1.37 |    $0.46 |     2.9 |
|   5 | claude |        2 |   0 |        7 |   4 |   2 |       10.2 |    3.2 |    24.6% | $0.99 |    $0.60 |     2.4 |
|   6 | claude |        2 |   0 |        7 |   3 |   2 |        8.9 |    1.9 |    15.8% | $1.22 |    $0.78 |     2.1 |
|   7 | claude |        4 |   1 |        8 |   4 |   0 |       13.1 |    5.1 |    18.9% | $0.88 |    $0.79 |     2.2 |
|   8 | codex  |        1 |   1 |        9 |   5 |   0 |       17.8 |    8.8 |    23.3% | $0.15 |    $0.72 |     0.1 |
|   9 | codex  |        6 |   5 |       14 |   9 |   1 |       30.0 |   16.0 |    33.7% | $0.31 |    $0.48 |     1.2 |
|  10 | codex  |       10 |   5 |       19 |  10 |   4 |       30.3 |   11.3 |    25.5% | $0.30 |    $0.37 |     1.3 |
|  11 | codex  |        6 |   2 |       21 |  12 |   1 |       51.0 |   30.0 |    28.1% | $0.30 |    $0.35 |     1.2 |
|  12 | codex  |        8 |   1 |       22 |   9 |   5 |       29.4 |    7.4 |    16.3% | $0.31 |    $0.35 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       14 |       16.0 |    2.0 |    10.8% |       – |
| all sources    | Chao2     |        12 |       22 |       12.0 |   45.0 |    67.2% |       – |
| codex × claude | Chapman   |         – |       22 |       67.0 |   45.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                          | where                                                                      | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Overlapping newer endpoint blocks grabbing the picked measurement's handle; the drag starts a new measurement instead                                                                           | packages/measure/src/measureLayer.ts:60                                    |     1 |     1 |      4 | medium   |
| D2  | Picked-node shortcut skips the layer check, so readout and Delete still target a picked measurement moved off the layer                                                                         | packages/measure/src/measurements.ts:57                                    |     1 |     1 |      0 | medium   |
| D3  | MeasureReadout stories ignore changed args, so editing story controls doesn't change the rendered readout                                                                                       | packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx:33 (Held)   |     2 |     0 |      3 | low      |
| D4  | Dragging a measurement's end onto its other end commits a zero-length measurement, which creating a measurement refuses                                                                         | packages/measure/src/measureActions.ts:166 (measureDragAction onEnd)       |     3 |     0 |      1 | low      |
| D5  | Shift during a measurement end drag doesn't constrain the angle as it does while drawing a measurement                                                                                          | packages/measure/src/measureActions.ts:153 (measureDragAction start)       |     4 |     0 |      1 | low      |
| D6  | A locked picked measurement still draws edit handles that no drag can use                                                                                                                       | packages/measure/src/measureLayer.ts:46 (createMeasureLayer draw)          |     4 |     0 |      3 | low      |
| D7  | An end or move drag that ends where it started still commits an undo step                                                                                                                       | packages/measure/src/measureActions.ts:170 (measureDragAction onEnd)       |     4 |     0 |      4 | low      |
| D8  | Clear all counts and deletes hidden measurements that every other measure path skips                                                                                                            | packages/measure/src/measureCommands.ts:107 (clearAll, `all`)              |     7 |     0 |      1 | low      |
| D9  | Under unequal axis zoom, the handle hit radius uses the larger world-unit reach as a circular world threshold, so handles claim clicks well beyond six screen pixels on the more magnified axis | packages/measure/src/measureLayer.ts:60                                    |     8 |     5 |      0 | medium   |
| D10 | Dragging an endpoint onto the other end previews a collapsed measurement that the release then rejects                                                                                          | packages/measure/src/measureActions.ts:169 (measureDragAction)             |     9 |     3 |      0 | low      |
| D11 | The readout can display a draft measurement while its buttons act on an older measurement                                                                                                       | packages/measure/src/MeasureReadout/MeasureReadout.tsx:72 (MeasureReadout) |     9 |     4 |      0 | medium   |
| D12 | On short measurements the start handle loses presses centered on it                                                                                                                             | packages/measure/src/measureHit.ts:35 (measureHitAt)                       |     9 |     4 |      0 | medium   |
| D13 | The measure tool's angle setting is ignored when dragging a picked measurement's endpoint                                                                                                       | packages/measure/src/measureActions.ts:163 (measureDragAction)             |     9 |     2 |      0 | medium   |
| D14 | The default readout story selects a shape that does not exist                                                                                                                                   | packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx:58 (Held)   |     9 |     2 |      0 | low      |
| D15 | Clear all leaves hidden measurements in the document                                                                                                                                            | packages/measure/src/measureCommands.ts:105 (clearAll)                     |    10 |     2 |      0 | medium   |
| D16 | Move by uses stored endpoints while the readout shows edited endpoints                                                                                                                          | packages/measure/src/measureCommands.ts:17 (current)                       |    10 |     1 |      0 | low      |
| D17 | Ordinary scene data can be mistaken for measurement geometry                                                                                                                                    | packages/measure/src/measurement.ts:92 (measureEndsOf)                     |    10 |     1 |      0 | medium   |
| D18 | Measurement edits do not recheck locks before committing                                                                                                                                        | packages/measure/src/measureActions.ts:181 (measureDragAction)             |    10 |     1 |      0 | medium   |
| D19 | The measurement readout clips controls and values on narrow canvases                                                                                                                            | packages/measure/src/MeasureReadout/MeasureReadout.module.css:1 (.readout) |    10 |     2 |      0 | medium   |
| D20 | Committing a measurement changes the shape of its ticks under nonuniform zoom                                                                                                                   | packages/measure/src/measurePainter.ts:45 (MEASURE_PAINTER.paint)          |    11 |     2 |      0 | medium   |
| D21 | The endpoint drag's angle step is missing from its typed binding parameters                                                                                                                     | packages/measure/src/actionParamSchema.ts:8 (ActionParamSchema)            |    11 |     1 |      0 | low      |
| D22 | Finishing a measurement on a locked annotation layer attempts a forbidden insert                                                                                                                | packages/measure/src/measureActions.ts:69 (measureCreateAction)            |    12 |     1 |      0 | medium   |
