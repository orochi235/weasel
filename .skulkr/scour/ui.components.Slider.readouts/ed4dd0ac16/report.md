# ui.components.Slider.readouts: saturation

Repeated blind reviews of the area `ui.components.Slider.readouts` (7 files, 961 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (19.8%). The next defect should cost about $0.17. `skulkr scour report ui.components.Slider.readouts` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        8 |   7 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.22 |    $0.03 |     1.6 |
|   3 | codex  |       11 |   6 |       14 |   9 |   4 |       20.8 |    6.8 |    31.2% | $0.27 |    $0.04 |     2.0 |
|   4 | codex  |       10 |   2 |       16 |   7 |   5 |       19.7 |    3.7 |    15.8% | $0.22 |    $0.04 |     1.7 |
|   5 | codex  |       10 |   1 |       17 |   5 |   4 |       19.5 |    2.5 |     8.9% | $0.17 |    $0.05 |     1.4 |
|   6 | codex  |        7 |   7 |       24 |  12 |   4 |       39.0 |   15.0 |    22.5% | $0.49 |    $0.06 |     2.9 |
|   7 | codex  |        9 |   4 |       28 |  12 |   8 |       35.7 |    7.7 |    17.5% | $0.56 |    $0.07 |     2.7 |
|   8 | codex  |        6 |   3 |       31 |  14 |   5 |       48.1 |   17.1 |    19.8% | $0.53 |    $0.08 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       15 |       30.0 |   15.0 |    37.9% |       – |
| all sources | Chao2     |         8 |       31 |        8.0 |   17.1 |    19.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                | where                                                                                                                                                           | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Straight-slider readouts can overlap after their content resizes.                                                                     | packages/ui/src/components/Slider/ReadoutsBelow.tsx:43                                                                                                          |     1 |     5 | medium   |
| D2  | Curved readouts overlap across the seam of a ring.                                                                                    | packages/ui/src/components/Slider/ReadoutsAlong.tsx:20 (ReadoutsAlong)                                                                                          |     2 |     3 | medium   |
| D3  | Curved readout rows overlap when a custom readout is taller than one line.                                                            | packages/ui/src/components/Slider/Slider.module.css:358 (.readoutsAlong > .readoutAlong)                                                                        |     2 |     4 | medium   |
| D4  | Large straight dot thumbs cover labels below a thin track.                                                                            | packages/ui/src/components/Slider/Slider.module.css:129 (.thumb.dot)                                                                                            |     2 |     3 | medium   |
| D5  | Later regions intercept presses on the right side of idle thumbs.                                                                     | packages/ui/src/components/Slider/Slider.module.css:363 (.region)                                                                                               |     2 |     1 | medium   |
| D6  | A multiline stop label overlaps the straight slider's readout.                                                                        | packages/ui/src/components/Slider/Slider.module.css:219 (.withStopLabels .row)                                                                                  |     2 |     3 | medium   |
| D7  | Each press of Add at startup adds a thumb at the same position.                                                                       | packages/ui/src/components/Slider/Slider.stories.tsx:355 (PlaygroundView)                                                                                       |     2 |     3 | medium   |
| D8  | The playback rate story overstates how many stops crowd the start of a linear track.                                                  | packages/ui/src/components/Slider/Slider.detents.stories.tsx:39 (DetentsPlaybackRate)                                                                           |     2 |     3 | low      |
| D9  | Bordered straight thumbs overshoot the track at its inside-fit maximum.                                                               | packages/ui/src/components/Slider/Slider.module.css:101 (.thumb)                                                                                                |     3 |     2 | low      |
| D10 | Straight below-thumb readouts span a wider area than the thumb rail.                                                                  | packages/ui/src/components/Slider/Slider.module.css:152 (.readoutsBelow)                                                                                        |     3 |     2 | low      |
| D11 | The log-scale story accepts domains that crash the preview.                                                                           | packages/ui/src/components/Slider/Slider.stories.tsx:258 (RegionsOnALogScale)                                                                                   |     3 |     4 | medium   |
| D12 | The log-scale story shows a grab cursor on regions that cannot move.                                                                  | packages/ui/src/components/Slider/Slider.stories.module.css:16 (.region)                                                                                        |     3 |     1 | low      |
| D13 | The active-range examples hatch over the selected interval after the thumbs cross.                                                    | packages/ui/src/components/Slider/Slider.stories.tsx:237 (ActiveRangeHatchStory), packages/ui/src/components/Slider/Slider.stories.tsx:306 (HueAlongADialStory) |     3 |     2 | low      |
| D14 | The detent examples overflow narrow preview panels.                                                                                   | packages/ui/src/components/Slider/Slider.detents.stories.module.css:5 (.wide)                                                                                   |     3 |     1 | low      |
| D15 | Adding a Playground thumb can violate the ordered constraint.                                                                         | packages/ui/src/components/Slider/Slider.stories.tsx:355 (PlaygroundView)                                                                                       |     4 |     1 | medium   |
| D16 | Log-scale region labels spill out when their regions collapse.                                                                        | packages/ui/src/components/Slider/Slider.stories.module.css:9 (.region)                                                                                         |     4 |     2 | low      |
| D17 | Curved readouts can overlap visually even when their arc-length intervals are disjoint.                                               | packages/ui/src/components/Slider/ReadoutsAlong.tsx:20 (ReadoutsAlong)                                                                                          |     5 |     1 | medium   |
| D18 | An empty curved readout stops all the other curved readouts from stacking into rows.                                                  | packages/ui/src/components/Slider/ReadoutsAlong.tsx:47 (ReadoutsAlong)                                                                                          |     6 |     3 | medium   |
| D19 | Labels on a curved slider can be covered by a large dot thumb.                                                                        | packages/ui/src/components/Slider/Slider.module.css:351 (.curved .stopLabel)                                                                                    |     6 |     3 | medium   |
| D20 | A curved readout moved to a new row can still collide with another readout in that row.                                               | packages/ui/src/components/Slider/ReadoutsAlong.tsx:48 (ReadoutsAlong)                                                                                          |     6 |     1 | medium   |
| D21 | When a stop label grows, curved readouts are not re-stacked and can be left overlapping.                                              | packages/ui/src/components/Slider/ReadoutsAlong.tsx:55 (ReadoutsAlong)                                                                                          |     6 |     2 | medium   |
| D22 | An empty readout on a straight slider still takes up a row of text height.                                                            | packages/ui/src/components/Slider/ReadoutsBelow.tsx:21 (stagger)                                                                                                |     6 |     3 | low      |
| D23 | Stop labels next to each other on a straight track can print over one another.                                                        | packages/ui/src/components/Slider/Slider.module.css:245 (.stopLabel)                                                                                            |     6 |     1 | medium   |
| D24 | After the Playground range is shrunk, newly added thumbs can land outside the range.                                                  | packages/ui/src/components/Slider/Slider.stories.tsx:353 (withThumbInWidestGap)                                                                                 |     6 |     3 | medium   |
| D25 | Curved readout rows are not re-stacked when a CSS track metric changes, leaving them stale                                            | packages/ui/src/components/Slider/ReadoutsAlong.tsx:55 (ReadoutsAlong)                                                                                          |     7 |     1 | medium   |
| D26 | Text in a below-thumb readout catches presses that land inside the track's hit slop                                                   | packages/ui/src/components/Slider/Slider.module.css:169 (.readoutBelow)                                                                                         |     7 |     1 | medium   |
| D27 | Editing the log-scale story's domain can shrink the region it demonstrates to nothing                                                 | packages/ui/src/components/Slider/Slider.stories.tsx:269 (RegionsOnALogScale)                                                                                   |     7 |     1 | medium   |
| D28 | The log-scale story lets its thumbs cross, which erases the draggable region                                                          | packages/ui/src/components/Slider/Slider.stories.tsx:268 (RegionsOnALogScale)                                                                                   |     7 |     1 | medium   |
| D29 | A large dot thumb on a curved slider covers the curved readouts below it.                                                             | packages/ui/src/components/Slider/Slider.module.css:371 (curved readout rule)                                                                                   |     8 |     1 | medium   |
| D30 | Shrinking the Playground range leaves existing thumbs and their readouts outside the new range, because their values are not clamped. | packages/ui/src/components/Slider/Slider.stories.tsx:370 (PlaygroundView)                                                                                       |     8 |     1 | low      |
| D31 | Switching the Playground to ordered keeps thumbs that are already out of order, so the ordered constraint is broken from the start.   | packages/ui/src/components/Slider/Slider.stories.tsx:370 (PlaygroundView)                                                                                       |     8 |     1 | low      |
