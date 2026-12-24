# ui.components.Slider.hooks: saturation

Repeated blind reviews of the area `ui.components.Slider.hooks` (8 files, 703 lines) at the frozen commit
`e30a802c50`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Stopped: D40 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report ui.components.Slider.hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.69 |    $0.23 |     1.7 |
|   2 | claude |        3 |   0 |        3 |   0 |   3 |        3.0 |    0.0 |     0.0% | $0.93 |    $0.54 |     1.8 |
|   3 | claude |        3 |   0 |        3 |   0 |   0 |        3.0 |    0.0 |     0.0% | $0.56 |    $0.73 |     1.6 |
|   4 | claude |        4 |   1 |        4 |   1 |   0 |        4.0 |    0.0 |     0.0% | $0.62 |    $0.70 |     1.8 |
|   5 | claude |        3 |   0 |        4 |   1 |   0 |        4.0 |    0.0 |     0.0% | $0.53 |    $0.83 |     1.5 |
|   6 | codex  |        1 |   1 |        5 |   2 |   0 |        5.8 |    0.8 |     8.4% | $0.01 |    $0.67 |     0.2 |
|   7 | codex  |       13 |  11 |       16 |  12 |   1 |       44.3 |   28.3 |    38.9% | $0.29 |    $0.23 |     2.4 |
|   8 | codex  |       13 |   5 |       21 |  10 |   7 |       27.3 |    6.3 |    19.4% | $0.29 |    $0.19 |     2.3 |
|   9 | codex  |       15 |   5 |       26 |  10 |   8 |       31.6 |    5.6 |    14.4% | $0.26 |    $0.16 |     2.2 |
|  10 | codex  |       14 |   5 |       31 |  13 |   6 |       43.7 |   12.7 |    16.4% | $0.25 |    $0.14 |     2.2 |
|  11 | codex  |        5 |   5 |       36 |  18 |   6 |       60.5 |   24.5 |    21.9% | $0.38 |    $0.13 |     1.4 |
|  12 | codex  |        7 |   4 |       40 |  19 |   9 |       58.4 |   18.4 |    20.8% | $0.38 |    $0.13 |     1.5 |
|  13 | codex  |        5 |   2 |       42 |  19 |  10 |       58.7 |   16.7 |    19.6% | $0.42 |    $0.13 |     1.6 |
|  14 | codex  |        5 |   2 |       44 |  21 |   7 |       73.3 |   29.3 |    21.3% | $0.38 |    $0.14 |     1.5 |
|  15 | codex  |        3 |   2 |       46 |  23 |   7 |       81.3 |   35.3 |    22.7% | $0.34 |    $0.14 |     1.2 |
|  16 | codex  |        6 |   2 |       48 |  24 |   7 |       86.6 |   38.6 |    22.4% | $0.40 |    $0.14 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       17 |       39.9 |   22.9 |    34.2% |       – |
| all sources    | Chao2     |        16 |       48 |       16.0 |   38.6 |    22.4% |       – |
| claude × codex | Chapman   |         – |       48 |       77.3 |   29.3 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                                                                                   | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A track press beside two coincident thumbs moves the wrong one, backwards, under `ordered`                                | packages/ui/src/components/Slider/useSliderPointer.ts:84 (onTrackPointerDown)                                           |     1 |      5 |     0 | medium   |
| D2  | A region drag can land a thumb exactly on its outer neighbor, closer than any thumb drag allows                           | packages/ui/src/components/Slider/useRegionDrag.ts:33 (regionReach)                                                     |     1 |      5 |     1 | medium   |
| D3  | The thumb context menu removes a thumb while a drag of it is still running                                                | packages/ui/src/components/Slider/useSliderPointer.ts:46 (onThumbContextMenu)                                           |     1 |      5 |     0 | medium   |
| D4  | A drag already running when the slider becomes disabled or read-only still commits its value                              | packages/ui/src/components/Slider/useSliderHold.ts:52 (pointer), packages/ui/src/components/Slider/useThumbDrags.ts:107 |     4 |      1 |     4 | medium   |
| D5  | Releasing a thumb after dragging it away and back to its starting value emits neither a commit nor a cancel callback.     | packages/ui/src/components/Slider/useThumbDrags.ts:23                                                                   |     6 |      0 |     2 | medium   |
| D6  | Replacing the detent list during a drag can throw on release.                                                             | packages/ui/src/components/Slider/useDetents.ts:121 (useDetents)                                                        |     7 |      0 |     4 | medium   |
| D7  | Border-only resizes leave the measured box stale.                                                                         | packages/ui/src/components/Slider/useBoxes.ts:47 (useBoxes)                                                             |     7 |      0 |     2 | low      |
| D8  | Snapping the two region endpoints independently can resize the region.                                                    | packages/ui/src/components/Slider/useRegionDrag.ts:77 (useRegionDrag)                                                   |     7 |      0 |     3 | medium   |
| D9  | Dragging a region can activate the button inside it.                                                                      | packages/ui/src/components/Slider/useRegionDrag.ts:83 (useRegionDrag)                                                   |     7 |      0 |     4 | medium   |
| D10 | Canceling a detent drag can overwrite a controlled value that lies between detents.                                       | packages/ui/src/components/Slider/useDetents.ts:115 (useDetents)                                                        |     7 |      0 |     1 | medium   |
| D11 | A track press can commit a value that violates strict snapping.                                                           | packages/ui/src/components/Slider/useSliderPointer.ts:93 (useSliderPointer)                                             |     7 |      0 |     3 | medium   |
| D12 | Step rounding can erase a magnetic stop directly under the pointer.                                                       | packages/ui/src/components/Slider/useSpan.ts:53 (useScale)                                                              |     7 |      0 |     3 | medium   |
| D13 | A region drag can pass through a magnetic stop without snapping.                                                          | packages/ui/src/components/Slider/useRegionDrag.ts:77 (useRegionDrag)                                                   |     7 |      0 |     1 | medium   |
| D14 | Shift-drag can collapse two ordered thumbs onto the same value.                                                           | packages/ui/src/components/Slider/useThumbDrags.ts:120 (useThumbDrags)                                                  |     7 |      0 |     1 | medium   |
| D15 | An active thumb drag can restore a thumb deleted by the caller.                                                           | packages/ui/src/components/Slider/useThumbDrags.ts:76 (useThumbDrags)                                                   |     7 |      0 |     2 | medium   |
| D16 | Releasing a drag can overwrite keyboard edits made during that drag.                                                      | packages/ui/src/components/Slider/useSliderHold.ts:53 (useSliderHold)                                                   |     7 |      0 |     3 | medium   |
| D17 | Region drags pass an incomplete thumb list to bounds callbacks.                                                           | packages/ui/src/components/Slider/useRegionDrag.ts:33 (regionReach)                                                     |     8 |      0 |     3 | medium   |
| D18 | A track press can focus a different slider embedded in a region.                                                          | packages/ui/src/components/Slider/useSliderPointer.ts:98 (useSliderPointer)                                             |     8 |      0 |     1 | low      |
| D19 | A thumb drop checks the last move's location instead of the release location.                                             | packages/ui/src/components/Slider/useThumbDrags.ts:93 (useThumbDrags)                                                   |     8 |      0 |     3 | medium   |
| D20 | A magnetic infinity stop can grab the thumb inside the finite range.                                                      | packages/ui/src/components/Slider/useSpan.ts:53 (useScale)                                                              |     8 |      0 |     2 | medium   |
| D21 | Layout measurements include transforms for sliders mounted in an iframe.                                                  | packages/ui/src/components/Slider/useBoxes.ts:39 (useBoxes)                                                             |     8 |      0 |     1 | low      |
| D22 | The track handler can take over presses on region content.                                                                | packages/ui/src/components/Slider/useSliderPointer.ts:65 (useSliderPointer)                                             |     9 |      0 |     2 | medium   |
| D23 | Enabling removal during a drag leaves drag-off removal unavailable for that drag.                                         | packages/ui/src/components/Slider/useThumbDrags.ts:77 (useThumbDrags)                                                   |     9 |      0 |     2 | low      |
| D24 | Detent callbacks throw when the slider removes its only thumb.                                                            | packages/ui/src/components/Slider/useDetents.ts:120 (useDetents)                                                        |     9 |      0 |     1 | medium   |
| D25 | Fast detent drags skip intermediate onInput values.                                                                       | packages/ui/src/components/Slider/useDetents.ts:112 (useDetents)                                                        |     9 |      0 |     1 | low      |
| D26 | Dragging a thumb by its edge makes its value jump to the pointer position.                                                | packages/ui/src/components/Slider/useThumbDrags.ts:76 (useThumbDrags)                                                   |     9 |      0 |     1 | medium   |
| D27 | Strict region drags reject valid one-stop moves when the stops are unevenly spaced.                                       | packages/ui/src/components/Slider/useRegionDrag.ts:72 (useRegionDrag)                                                   |    10 |      0 |     1 | medium   |
| D28 | Thumb drag snapping can leave a strict slider between stops.                                                              | packages/ui/src/components/Slider/useThumbDrags.ts:76 (beginThumbDrag)                                                  |    10 |      0 |     1 | medium   |
| D29 | A commit-only detent slider announces the old choice while previewing a new one.                                          | packages/ui/src/components/Slider/useDetents.ts:110 (useDetents)                                                        |    10 |      0 |     1 | medium   |
| D30 | Shift-dragging all thumbs can leave them off the step grid.                                                               | packages/ui/src/components/Slider/useThumbDrags.ts:114 (beginShiftAllDrag)                                              |    10 |      0 |     1 | medium   |
| D31 | A track press that selects the current value sends a preview without a commit or cancel callback.                         | packages/ui/src/components/Slider/useSliderPointer.ts:96 (onTrackPointerDown)                                           |    10 |      0 |     1 | medium   |
| D32 | A drag can commit a detent that replaced the one it previewed                                                             | packages/ui/src/components/Slider/useDetents.ts:144 (useDetents)                                                        |    11 |      0 |     4 | medium   |
| D33 | Selecting a repeated detent value moves the thumb back to its first occurrence                                            | packages/ui/src/components/Slider/useDetents.ts:58 (detentIndex)                                                        |    11 |      0 |     3 | medium   |
| D34 | A nested thumb's context menu can remove its enclosing thumb too                                                          | packages/ui/src/components/Slider/useSliderInput.ts:47 (useSliderInput)                                                 |    11 |      0 |     3 | medium   |
| D35 | A synthetic infinity stop can turn one finite stop into an even-spaced range                                              | packages/ui/src/components/Slider/useSpan.ts:15 (useSpan)                                                               |    11 |      0 |     1 | medium   |
| D36 | A pointer on the finite maximum can select the previous step                                                              | packages/ui/src/components/Slider/useSpan.ts:53 (useScale)                                                              |    11 |      0 |     2 | medium   |
| D37 | A display-only slider takes presses and opens edits                                                                       | packages/ui/src/components/Slider/useSliderEdits.ts:17 (useSliderEdits)                                                 |    12 |      0 |     1 | medium   |
| D38 | Home and End can commit values outside a strict slider's detents                                                          | packages/ui/src/components/Slider/useSliderInput.ts:57 (useSliderInput)                                                 |    12 |      0 |     3 | medium   |
| D39 | Alt still lands on a magnetic stop when its value is exact                                                                | packages/ui/src/components/Slider/useSpan.ts:55 (useScale)                                                              |    12 |      0 |     1 | low      |
| D40 | A border-only resize leaves slider layout measurements stale                                                              | packages/ui/src/components/Slider/useResizeWatch.ts:15 (useResizeWatch)                                                 |    12 |      0 |     5 | low      |
| D41 | Strict ordered sliders can strand a thumb because the step gap is applied between neighbors instead of the detent spacing | packages/ui/src/components/Slider/useSliderInput.ts:57 (useSliderInput)                                                 |    13 |      0 |     1 | medium   |
| D42 | Clamping the snap-distance map pulls values back from beyond the rail                                                     | packages/ui/src/components/Slider/useSpan.ts:40 (useScale)                                                              |    13 |      0 |     1 | low      |
| D43 | A context menu event from a portal rendered by a custom thumb can trigger removal of that thumb                           | packages/ui/src/components/Slider/useSliderInput.ts:47 (useSliderInput)                                                 |    14 |      0 |     1 | medium   |
| D44 | A group drag can turn a finite endpoint into infinity before it reaches the infinity stop                                 | packages/ui/src/components/Slider/useSpan.ts:64 (useScale)                                                              |    14 |      0 |     1 | medium   |
| D45 | Canceling a detent drag replays the intervening detent values as new previews.                                            | packages/ui/src/components/Slider/useDetents.ts:138 (useDetents)                                                        |    15 |      0 |     1 | medium   |
| D46 | A key press calls the step callback while a drag is still open.                                                           | packages/ui/src/components/Slider/useSliderInput.ts:57 (useSliderInput)                                                 |    15 |      0 |     1 | low      |
| D47 | A slider painter's CSS position runs backward in RTL                                                                      | packages/ui/src/components/Slider/useSliderGeometry.ts:52 (trackCtxOf)                                                  |    16 |      0 |     1 | medium   |
| D48 | Fractional rail widths move the measured endpoint away from the drawn endpoint                                            | packages/ui/src/components/Slider/useBoxes.ts:16 (layoutBox)                                                            |    16 |      0 |     1 | low      |
