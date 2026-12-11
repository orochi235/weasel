# measure: saturation

Repeated blind reviews of the area `measure` (21 files, 1250 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.40. `skulkr scour report measure` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         2 |        4 |        4.5 |    0.5 |    11.1% |       – |
| all sources    | Chao2     |         7 |        8 |        7.0 |    5.1 |    18.9% |       – |
| codex × claude | Chapman   |         – |        8 |       11.0 |    3.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                  | where                                                                    | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Overlapping newer endpoint blocks grabbing the picked measurement's handle; the drag starts a new measurement instead   | packages/measure/src/measureLayer.ts:60                                  |     1 |     1 |      4 | medium   |
| D2  | Picked-node shortcut skips the layer check, so readout and Delete still target a picked measurement moved off the layer | packages/measure/src/measurements.ts:57                                  |     1 |     1 |      0 | medium   |
| D3  | MeasureReadout stories ignore changed args, so editing story controls doesn't change the rendered readout               | packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx:33 (Held) |     2 |     0 |      3 | low      |
| D4  | Dragging a measurement's end onto its other end commits a zero-length measurement, which creating a measurement refuses | packages/measure/src/measureActions.ts:166 (measureDragAction onEnd)     |     3 |     0 |      1 | low      |
| D5  | Shift during a measurement end drag doesn't constrain the angle as it does while drawing a measurement                  | packages/measure/src/measureActions.ts:153 (measureDragAction start)     |     4 |     0 |      1 | low      |
| D6  | A locked picked measurement still draws edit handles that no drag can use                                               | packages/measure/src/measureLayer.ts:46 (createMeasureLayer draw)        |     4 |     0 |      3 | low      |
| D7  | An end or move drag that ends where it started still commits an undo step                                               | packages/measure/src/measureActions.ts:170 (measureDragAction onEnd)     |     4 |     0 |      4 | low      |
| D8  | Clear all counts and deletes hidden measurements that every other measure path skips                                    | packages/measure/src/measureCommands.ts:107 (clearAll, `all`)            |     7 |     0 |      1 | low      |
