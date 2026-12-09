# ui.components.Slider.geometry: saturation

Repeated blind reviews of the area `ui.components.Slider.geometry` (14 files, 909 lines) at the frozen commit
`e30a802c50`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $3.63. `skulkr scour report ui.components.Slider.geometry` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.90 |    $0.30 |     1.7 |
|   2 | claude |        2 |   0 |        3 |   1 |   2 |        3.1 |    0.1 |     4.0% | $0.64 |    $0.51 |     1.6 |
|   3 | claude |        1 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |     8.3% | $0.65 |    $0.73 |     1.6 |
|   4 | claude |        2 |   1 |        4 |   1 |   2 |        4.2 |    0.2 |     5.4% | $0.71 |    $0.72 |     1.7 |
|   5 | claude |        1 |   0 |        4 |   1 |   1 |        4.0 |    0.0 |     7.4% | $0.59 |    $0.87 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         5 |        4 |        4.0 |    0.0 |     7.4% |       – |
| all sources | Chao2     |         5 |        4 |        5.0 |    0.0 |     7.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                                                        | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A thumb's aria-valuemin/aria-valuemax take its `bounds` unclipped to the track, so they report values past `min`/`max` (even ±Infinity) | packages/ui/src/components/Slider/thumbDragValues.ts:8 (draggedValue), :20 (reachOf)         |     1 |      3 | medium   |
| D2  | A shift-all drag that runs into an end leaves the thumbs off the step grid when `max - min` is not a multiple of `step`                 | packages/ui/src/components/Slider/thumbDragValues.ts:95 (shiftedValues, linear branch)       |     1 |      3 | low      |
| D3  | The curved gradient track takes hatch options given as `undefined` over the defaults, drawing a NaN pattern                             | packages/ui/src/components/Slider/paintGradientTrack.tsx:46 and :56 (paintGradientTrack)     |     1 |      2 | low      |
| D4  | A curved slider's drop-off reach counts stop ticks that are not drawn, while a straight slider never counts them                        | packages/ui/src/components/Slider/sliderGeometry.ts:93 (reachOf), :64 (lineGeometry measure) |     4 |      1 | low      |
