# ui.components.Slider.geometry: saturation

Repeated blind reviews of the area `ui.components.Slider.geometry` (21 files, 909 lines) at the frozen commit
`e30a802c50`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D29 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report ui.components.Slider.geometry` rewrites this file from the ledger.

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
|   6 | codex  |        1 |   1 |        5 |   2 |   1 |        5.4 |    0.4 |    16.7% | $0.15 |    $0.73 |     0.1 |
|   7 | codex  |       10 |  10 |       15 |  12 |   1 |       43.3 |   28.3 |    58.4% | $0.37 |    $0.27 |     1.7 |
|   8 | codex  |        7 |   3 |       18 |  11 |   5 |       28.6 |   10.6 |    36.1% | $0.34 |    $0.24 |     1.3 |
|   9 | codex  |        9 |   4 |       22 |  13 |   4 |       40.8 |   18.8 |    33.5% | $0.35 |    $0.21 |     1.5 |
|  10 | codex  |        9 |   0 |       22 |   7 |   8 |       24.8 |    2.8 |    12.1% | $0.35 |    $0.23 |     1.6 |
|  11 | codex  |        9 |   2 |       24 |   8 |   6 |       28.8 |    4.8 |    12.6% | $0.35 |    $0.23 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       20 |       24.1 |    4.1 |    11.8% |       – |
| all sources    | Chao2     |        11 |       24 |       11.0 |   80.0 |    76.9% |       – |
| claude × codex | Chapman   |         – |       24 |      104.0 |   80.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                                        | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A thumb's aria-valuemin/aria-valuemax take its `bounds` unclipped to the track, so they report values past `min`/`max` (even ±Infinity)                            | packages/ui/src/components/Slider/thumbDragValues.ts:8 (draggedValue), :20 (reachOf)         |     1 |      3 |     0 | medium   |
| D2  | A shift-all drag that runs into an end leaves the thumbs off the step grid when `max - min` is not a multiple of `step`                                            | packages/ui/src/components/Slider/thumbDragValues.ts:95 (shiftedValues, linear branch)       |     1 |      3 |     0 | low      |
| D3  | The curved gradient track takes hatch options given as `undefined` over the defaults, drawing a NaN pattern                                                        | packages/ui/src/components/Slider/paintGradientTrack.tsx:46 and :56 (paintGradientTrack)     |     1 |      2 |     0 | low      |
| D4  | A curved slider's drop-off reach counts stop ticks that are not drawn, while a straight slider never counts them                                                   | packages/ui/src/components/Slider/sliderGeometry.ts:93 (reachOf), :64 (lineGeometry measure) |     4 |      1 |     0 | low      |
| D5  | A track press beside two coincident thumbs moves the wrong one, backwards, under `ordered`                                                                         | packages/ui/src/components/Slider/useSliderPointer.ts:84 (onTrackPointerDown)                |     – |      0 |     0 | medium   |
| D6  | A region drag can land a thumb exactly on its outer neighbor, closer than any thumb drag allows                                                                    | packages/ui/src/components/Slider/useRegionDrag.ts:33 (regionReach)                          |     – |      0 |     0 | medium   |
| D7  | Releasing a thumb after dragging it away and back to its starting value emits neither a commit nor a cancel callback.                                              | packages/ui/src/components/Slider/useThumbDrags.ts:23                                        |     – |      0 |     0 | medium   |
| D8  | Snapping the two region endpoints independently can resize the region.                                                                                             | packages/ui/src/components/Slider/useRegionDrag.ts:77 (useRegionDrag)                        |     – |      0 |     0 | medium   |
| D9  | Dragging a region can activate the button inside it.                                                                                                               | packages/ui/src/components/Slider/useRegionDrag.ts:83 (useRegionDrag)                        |     – |      0 |     0 | medium   |
| D10 | A track press can commit a value that violates strict snapping.                                                                                                    | packages/ui/src/components/Slider/useSliderPointer.ts:93 (useSliderPointer)                  |     – |      0 |     0 | medium   |
| D11 | A region drag can pass through a magnetic stop without snapping.                                                                                                   | packages/ui/src/components/Slider/useRegionDrag.ts:77 (useRegionDrag)                        |     – |      0 |     0 | medium   |
| D12 | Shift-drag can collapse two ordered thumbs onto the same value.                                                                                                    | packages/ui/src/components/Slider/useThumbDrags.ts:120 (useThumbDrags)                       |     – |      0 |     0 | medium   |
| D13 | An active thumb drag can restore a thumb deleted by the caller.                                                                                                    | packages/ui/src/components/Slider/useThumbDrags.ts:76 (useThumbDrags)                        |     – |      0 |     0 | medium   |
| D14 | Region drags pass an incomplete thumb list to bounds callbacks.                                                                                                    | packages/ui/src/components/Slider/useRegionDrag.ts:33 (regionReach)                          |     – |      0 |     0 | medium   |
| D15 | A track press can focus a different slider embedded in a region.                                                                                                   | packages/ui/src/components/Slider/useSliderPointer.ts:98 (useSliderPointer)                  |     – |      0 |     0 | low      |
| D16 | A thumb drop checks the last move's location instead of the release location.                                                                                      | packages/ui/src/components/Slider/useThumbDrags.ts:93 (useThumbDrags)                        |     – |      0 |     0 | medium   |
| D17 | The track handler can take over presses on region content.                                                                                                         | packages/ui/src/components/Slider/useSliderPointer.ts:65 (useSliderPointer)                  |     – |      0 |     0 | medium   |
| D18 | Enabling removal during a drag leaves drag-off removal unavailable for that drag.                                                                                  | packages/ui/src/components/Slider/useThumbDrags.ts:77 (useThumbDrags)                        |     – |      0 |     0 | low      |
| D19 | Dragging a thumb by its edge makes its value jump to the pointer position.                                                                                         | packages/ui/src/components/Slider/useThumbDrags.ts:76 (useThumbDrags)                        |     – |      0 |     0 | medium   |
| D20 | Strict region drags reject valid one-stop moves when the stops are unevenly spaced.                                                                                | packages/ui/src/components/Slider/useRegionDrag.ts:72 (useRegionDrag)                        |     – |      0 |     0 | medium   |
| D21 | Thumb drag snapping can leave a strict slider between stops.                                                                                                       | packages/ui/src/components/Slider/useThumbDrags.ts:76 (beginThumbDrag)                       |     – |      0 |     0 | medium   |
| D22 | Shift-dragging all thumbs can leave them off the step grid.                                                                                                        | packages/ui/src/components/Slider/useThumbDrags.ts:114 (beginShiftAllDrag)                   |     – |      0 |     0 | medium   |
| D23 | A track press that selects the current value sends a preview without a commit or cancel callback.                                                                  | packages/ui/src/components/Slider/useSliderPointer.ts:96 (onTrackPointerDown)                |     – |      0 |     0 | medium   |
| D24 | A thumb steps on and consumes an arrow key pressed with Alt, Control or Meta, so an application shortcut using a modified arrow changes the focused slider instead | packages/ui/src/components/Slider/thumbKeys.ts:26                                            |     6 |      0 |     1 | low      |
| D25 | A region drag can pass through a forbidden interval in a dynamic bound                                                                                             | packages/ui/src/components/Slider/regionPlace.ts:59 (boundedReach)                           |     7 |      0 |     4 | medium   |
| D26 | Dragging a region can move its carried thumb off the step grid                                                                                                     | packages/ui/src/components/Slider/regionPlace.ts:145 (shiftedPair)                           |     7 |      0 |     1 | medium   |
| D27 | A shift-all drag bypasses individual thumb bounds                                                                                                                  | packages/ui/src/components/Slider/thumbDragValues.ts:127 (shiftedValues)                     |     7 |      0 |     3 | medium   |
| D28 | Shift-all can stop a full grid interval behind the nearest valid placement                                                                                         | packages/ui/src/components/Slider/thumbDragValues.ts:131 (shiftedValues)                     |     7 |      0 |     2 | medium   |
| D29 | A shift-all drag jumps to the opposite value limit at a ring seam                                                                                                  | packages/ui/src/components/Slider/thumbDrags.ts:82 (shiftAllRun)                             |     7 |      0 |     5 | medium   |
| D30 | Coincident endpoint thumbs on a ring do not share their hit area                                                                                                   | packages/ui/src/components/Slider/thumbPile.ts:28 (thumbInPile)                              |     7 |      0 |     3 | medium   |
| D31 | A narrow curved band uses the fallback thickness when deciding a drop                                                                                              | packages/ui/src/components/Slider/sliderGeometry.ts:90 (thicknessOf)                         |     7 |      0 |     3 | low      |
| D32 | Gradient paint disappears when a short shape collapses the thumb span                                                                                              | packages/ui/src/components/Slider/paintGradientCurve.tsx:41 (GradientCurve)                  |     7 |      0 |     2 | low      |
| D33 | A dynamic lower bound can make a thumb emit a value past the track maximum                                                                                         | packages/ui/src/components/Slider/stops.ts:12 (resolveBounds)                                |     7 |      0 |     1 | medium   |
| D34 | A translucent gradient gains stripes at the joins of its curved segments                                                                                           | packages/ui/src/components/Slider/paintGradientCurve.tsx:50 (GradientCurve)                  |     7 |      0 |     5 | medium   |
| D35 | Region snapping can push a thumb past its bound at an endless end                                                                                                  | packages/ui/src/components/Slider/regionPlace.ts:144 (shiftedPair)                           |     8 |      0 |     3 | medium   |
| D36 | Dragging from the outside half of an end thumb loses the grab offset                                                                                               | packages/ui/src/components/Slider/thumbDrags.ts:43 (thumbRun)                                |     8 |      0 |     2 | medium   |
| D37 | Shift-drag changes a thumb even when the group cannot move                                                                                                         | packages/ui/src/components/Slider/thumbDragValues.ts:127 (shiftedValues)                     |     8 |      0 |     2 | medium   |
| D38 | Curved active ranges leave the inside-fit padding undimmed at a finite endpoint                                                                                    | packages/ui/src/components/Slider/paintGradientCurve.tsx:59 (GradientCurve)                  |     9 |      0 |     1 | low      |
| D39 | An ordered region drag can squeeze its own two thumbs closer than one step                                                                                         | packages/ui/src/components/Slider/regionPlace.ts:144 (shiftedPair)                           |     9 |      0 |     1 | medium   |
| D40 | A region drag with an endless endpoint can resize the translated region                                                                                            | packages/ui/src/components/Slider/regionPlace.ts:144 (shiftedPair)                           |     9 |      0 |     2 | medium   |
| D41 | An off-center thumb grab can make a track endpoint unreachable                                                                                                     | packages/ui/src/components/Slider/thumbDrags.ts:51 (thumbRun)                                |     9 |      0 |     3 | medium   |
| D42 | A region drag stopped by its neighbor can land both thumbs off the step grid                                                                                       | packages/ui/src/components/Slider/regionPlace.ts:142 (shiftedPair)                           |    11 |      0 |     1 | medium   |
| D43 | A strict region drag can change the region's width                                                                                                                 | packages/ui/src/components/Slider/regionDrag.ts:43 (regionRun)                               |    11 |      0 |     1 | medium   |
