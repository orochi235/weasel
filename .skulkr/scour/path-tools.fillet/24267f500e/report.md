# path-tools.fillet: saturation

Repeated blind reviews of the area `path-tools.fillet` (7 files, 845 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report path-tools.fillet` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       12 |  11 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.38 |    $0.03 |     2.6 |
|   3 | codex  |        9 |   2 |       15 |   7 |   7 |       17.3 |    2.3 |    14.6% | $0.30 |    $0.05 |     2.1 |
|   4 | codex  |        8 |   1 |       16 |   5 |   6 |       17.6 |    1.6 |     8.4% | $0.30 |    $0.06 |     2.0 |
|   5 | codex  |        7 |   1 |       17 |   4 |   5 |       18.3 |    1.3 |     6.0% | $0.35 |    $0.08 |     2.1 |
|   6 | codex  |        5 |   5 |       22 |   9 |   5 |       28.8 |    6.8 |    16.0% | $0.32 |    $0.08 |     1.3 |
|   7 | codex  |        4 |   2 |       24 |   9 |   7 |       29.0 |    5.0 |    14.3% | $0.29 |    $0.08 |     1.2 |
|   8 | codex  |        5 |   1 |       25 |   8 |   7 |       29.0 |    4.0 |    11.6% | $0.28 |    $0.09 |     1.0 |
|   9 | codex  |        5 |   1 |       26 |   9 |   5 |       33.2 |    7.2 |    13.2% | $0.26 |    $0.10 |     0.9 |
|  10 | codex  |        6 |   1 |       27 |   8 |   7 |       31.1 |    4.1 |    10.1% | $0.29 |    $0.10 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       10 |       13.2 |    3.2 |    12.8% |       – |
| all sources | Chao2     |        11 |       27 |       10.0 |    4.2 |    10.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                       | where                                                                     | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | The fillet radius readout can overstate the cut shown on the canvas.                                         | packages/path-tools/src/fillet/filletControls.ts:82                       |     1 |     4 | medium   |
| D2  | Pressing a visible corner of the fillet widget can miss the control.                                         | packages/path-tools/src/fillet/filletWidgets.ts:46,58                     |     1 |     1 | low      |
| D3  | A shape-only command can resize both the selected fillet and its untouched neighbor.                         | packages/path-tools/src/fillet/filletCommands.ts:69 (changeCorners)       |     2 |     3 | medium   |
| D4  | A neighbor's unused requested radius prevents an adjacent fillet from growing.                               | packages/path-tools/src/fillet/cornerRadii.ts:20 (withCornerRadii)        |     2 |     3 | medium   |
| D5  | A fillet drag ignores the release position.                                                                  | packages/path-tools/src/fillet/editFillet.ts:136 (editFilletAction)       |     2 |     3 | medium   |
| D6  | The fillet panel shows a round curvature for a sharp corner.                                                 | packages/path-tools/src/fillet/filletControls.ts:45 (FILLET_CONTROLS)     |     2 |     1 | medium   |
| D7  | Different curvature parameters can appear as a uniform selection.                                            | packages/path-tools/src/fillet/filletControls.ts:80 (filletControlsState) |     2 |     4 | low      |
| D8  | Fillet widgets can stack at the same point and hide other corners' drag targets.                             | packages/path-tools/src/fillet/filletWidgets.ts:40 (filletWidgetAt)       |     2 |     3 | low      |
| D9  | Handle snapping's preset documentation overstates which options are live.                                    | packages/path-tools/src/featurePresets.ts:73 (createHandleSnapPreset)     |     2 |     2 | low      |
| D10 | A fillet on the explicit closing vertex cannot be dragged back to zero.                                      | packages/path-tools/src/fillet/cornerRadii.ts:18 (withCornerRadii)        |     2 |     4 | medium   |
| D11 | Widgets on curved edges use the midpoint of a hypothetical straight cut.                                     | packages/path-tools/src/fillet/filletWidgets.ts:34 (cornerCutMiddle)      |     2 |     1 | low      |
| D12 | Dragging a fillet farther past its cap commits an unchanged edit.                                            | packages/path-tools/src/fillet/editFillet.ts:138 (editFilletAction)       |     2 |     2 | low      |
| D13 | Dragging many selected fillets repeatedly copies the full corner array.                                      | packages/path-tools/src/fillet/cornerRadii.ts:18 (withCornerRadii)        |     2 |     2 | medium   |
| D14 | Different radii can appear as a uniform selection in the radius control.                                     | packages/path-tools/src/fillet/filletControls.ts:81 (filletControlsState) |     3 |     3 | low      |
| D15 | Dragging an already sharp corner farther toward zero assigns it a fillet shape and commits an edit.          | packages/path-tools/src/fillet/editFillet.ts:138 (editFilletAction.start) |     3 |     2 | medium   |
| D16 | The fillet glyph points off-center under nonuniform zoom.                                                    | packages/path-tools/src/fillet/filletWidgets.ts:97 (filletWidgetCommands) |     4 |     2 | low      |
| D17 | A sharp corner can remain sharp when its shape is cycled with a neighboring corner also selected.            | packages/path-tools/src/fillet/filletCommands.ts:74 (changeCorners)       |     5 |     1 | medium   |
| D18 | Re-entering a crowded corner's drawn radius can shrink its cut                                               | packages/path-tools/src/fillet/cornerRadii.ts:29 (withCornerRadii)        |     6 |     4 | medium   |
| D19 | Dragging a closing corner selected through its alias leaves the other selected corners alone                 | packages/path-tools/src/fillet/editFillet.ts:105 (editFilletAction)       |     6 |     5 | medium   |
| D20 | Changing shape on a mixed selection shrinks an already rounded corner                                        | packages/path-tools/src/fillet/filletCommands.ts:76 (changeCorners)       |     6 |     4 | medium   |
| D21 | A nearby anchor can make a visible fillet widget ungrabbable                                                 | packages/path-tools/src/fillet/filletWidgets.ts:51 (filletWidgets)        |     6 |     1 | medium   |
| D22 | Setting the existing shape can enable a no-op on an explicitly closed contour                                | packages/path-tools/src/fillet/filletCommands.ts:72 (changeCorners)       |     6 |     2 | low      |
| D23 | Diagonally crowded fillet widgets keep overlapping hit targets                                               | packages/path-tools/src/fillet/filletWidgets.ts:55 (filletWidgets)        |     7 |     1 | low      |
| D24 | Zooming out on a dense path can stall fillet widget rendering and hit testing                                | packages/path-tools/src/fillet/filletWidgets.ts:76 (crowdedIn)            |     7 |     4 | medium   |
| D25 | The visible fillet widget outline extends beyond its hit area, so pressing its outer edge misses the control | packages/path-tools/src/fillet/filletWidgets.ts:32 (WIDGET_HIT_RADIUS_PX) |     8 |     2 | low      |
| D26 | The shape control misses disagreement between two custom corner shapes                                       | packages/path-tools/src/fillet/filletControls.ts:82 (filletControlsState) |     9 |     1 | low      |
| D27 | Editing one corner's radius can enlarge an unselected neighboring fillet                                     | packages/path-tools/src/fillet/cornerRadii.ts:28 (withCornerRadii)        |    10 |     1 | medium   |
