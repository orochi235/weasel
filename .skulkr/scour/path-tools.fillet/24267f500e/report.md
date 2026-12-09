# path-tools.fillet: saturation

Repeated blind reviews of the area `path-tools.fillet` (7 files, 845 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (6.5%). The next defect should cost about $0.35. `skulkr scour report path-tools.fillet` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       17 |       18.3 |    1.3 |     6.5% |       – |
| all sources | Chao2     |         6 |       17 |        5.0 |    1.3 |     6.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | The fillet radius readout can overstate the cut shown on the canvas.                                | packages/path-tools/src/fillet/filletControls.ts:82                       |     1 |     4 | medium   |
| D2  | Pressing a visible corner of the fillet widget can miss the control.                                | packages/path-tools/src/fillet/filletWidgets.ts:46,58                     |     1 |     1 | low      |
| D3  | A shape-only command can resize both the selected fillet and its untouched neighbor.                | packages/path-tools/src/fillet/filletCommands.ts:69 (changeCorners)       |     2 |     3 | medium   |
| D4  | A neighbor's unused requested radius prevents an adjacent fillet from growing.                      | packages/path-tools/src/fillet/cornerRadii.ts:20 (withCornerRadii)        |     2 |     3 | medium   |
| D5  | A fillet drag ignores the release position.                                                         | packages/path-tools/src/fillet/editFillet.ts:136 (editFilletAction)       |     2 |     3 | medium   |
| D6  | The fillet panel shows a round curvature for a sharp corner.                                        | packages/path-tools/src/fillet/filletControls.ts:45 (FILLET_CONTROLS)     |     2 |     1 | medium   |
| D7  | Different curvature parameters can appear as a uniform selection.                                   | packages/path-tools/src/fillet/filletControls.ts:80 (filletControlsState) |     2 |     4 | low      |
| D8  | Fillet widgets can stack at the same point and hide other corners' drag targets.                    | packages/path-tools/src/fillet/filletWidgets.ts:40 (filletWidgetAt)       |     2 |     3 | low      |
| D9  | Handle snapping's preset documentation overstates which options are live.                           | packages/path-tools/src/featurePresets.ts:73 (createHandleSnapPreset)     |     2 |     2 | low      |
| D10 | A fillet on the explicit closing vertex cannot be dragged back to zero.                             | packages/path-tools/src/fillet/cornerRadii.ts:18 (withCornerRadii)        |     2 |     4 | medium   |
| D11 | Widgets on curved edges use the midpoint of a hypothetical straight cut.                            | packages/path-tools/src/fillet/filletWidgets.ts:34 (cornerCutMiddle)      |     2 |     1 | low      |
| D12 | Dragging a fillet farther past its cap commits an unchanged edit.                                   | packages/path-tools/src/fillet/editFillet.ts:138 (editFilletAction)       |     2 |     2 | low      |
| D13 | Dragging many selected fillets repeatedly copies the full corner array.                             | packages/path-tools/src/fillet/cornerRadii.ts:18 (withCornerRadii)        |     2 |     2 | medium   |
| D14 | Different radii can appear as a uniform selection in the radius control.                            | packages/path-tools/src/fillet/filletControls.ts:81 (filletControlsState) |     3 |     3 | low      |
| D15 | Dragging an already sharp corner farther toward zero assigns it a fillet shape and commits an edit. | packages/path-tools/src/fillet/editFillet.ts:138 (editFilletAction.start) |     3 |     2 | medium   |
| D16 | The fillet glyph points off-center under nonuniform zoom.                                           | packages/path-tools/src/fillet/filletWidgets.ts:97 (filletWidgetCommands) |     4 |     2 | low      |
| D17 | A sharp corner can remain sharp when its shape is cycled with a neighboring corner also selected.   | packages/path-tools/src/fillet/filletCommands.ts:74 (changeCorners)       |     5 |     1 | medium   |
