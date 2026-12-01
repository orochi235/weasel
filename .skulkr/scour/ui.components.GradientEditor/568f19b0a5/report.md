# ui.components.GradientEditor: saturation

Repeated blind reviews of the area `ui.components.GradientEditor` (14 files, 1198 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.14. `skulkr scour report ui.components.GradientEditor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     0.2 |
|   2 | claude |        5 |   5 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $1.56 |    $0.26 |     3.5 |
|   3 | claude |        3 |   2 |        9 |   8 |   1 |       18.3 |    9.3 |    71.1% | $1.30 |    $0.34 |     3.8 |
|   4 | claude |        3 |   0 |        9 |   5 |   4 |       11.3 |    2.3 |    25.1% | $1.05 |    $0.46 |     3.0 |
|   5 | claude |        4 |   3 |       12 |   8 |   3 |       20.5 |    8.5 |    39.6% | $1.28 |    $0.45 |     4.1 |
|   6 | claude |        3 |   1 |       13 |   8 |   4 |       19.7 |    6.7 |    33.3% | $1.15 |    $0.50 |     3.2 |
|   7 | claude |        2 |   0 |       13 |   7 |   4 |       18.3 |    5.3 |    26.7% | $1.28 |    $0.60 |     3.7 |
|   8 | claude |        4 |   2 |       15 |   9 |   3 |       26.8 |   11.8 |    31.6% | $0.83 |    $0.58 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         7 |       14 |       31.4 |   17.4 |    34.9% |       – |
| all sources    | Chao2     |         8 |       15 |       26.8 |   11.8 |    31.6% |       – |
| codex × claude | Chapman   |         – |       15 |       21.5 |    6.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                                                                  | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A fractional in-range controlled selectedStop passes the bounds check and crashes StopEditor on an undefined stop instead of falling back to the first stop | packages/ui/src/components/GradientEditor/useStopSelection.ts:31                                                       |     1 |     1 |      0 | low      |
| D2  | Releasing a dragged handle at its starting value emits neither commit nor cancel, leaving an open preview/edit transaction                                  | packages/ui/src/components/GradientEditor/handleOverlay.tsx:57                                                         |     1 |     1 |      1 | medium   |
| D3  | Read-only handles put aria-readonly on role="button", an attribute that role does not support                                                               | packages/ui/src/components/GradientEditor/handleOverlay.tsx:84 (HandleOverlay), spread at :188 (DragPoint)             |     2 |     0 |      3 | low      |
| D4  | An add or removal that lands calls onSelectionChange twice with the same index, once from the focus-after-commit callback and once from the track's onFocus | packages/ui/src/components/GradientEditor/GradientStops.tsx:67 (useFocusAfterCommit callback) and :123 (track onFocus) |     2 |     0 |      5 | low      |
| D5  | Focus and selection after an add or remove are lost when the caller applies onChange after the next render                                                  | packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:22 (useFocusAfterCommit effect)                       |     2 |     0 |      1 | low      |
| D6  | A keyboard step on one handle while another handle is being dragged overwrites the shared edit session                                                      | packages/ui/src/components/GradientEditor/handleOverlay.tsx:160 (DragPoint onKeyDown)                                  |     2 |     0 |      2 | low      |
| D7  | Pressing Delete on a handle during a drag removes the stop, and releasing the drag then restores it                                                         | packages/ui/src/components/GradientEditor/GradientStops.tsx:126 (track onKeyDown)                                      |     2 |     0 |      3 | low      |
| D8  | Dragging an unselected stop off the track gives the selection to the stop that was selected before, not to the removed stop's neighbor                      | packages/ui/src/components/GradientEditor/GradientStops.tsx:135 (onRemoveThumb → useStopSelection.afterRemoval)        |     3 |     0 |      1 | low      |
| D9  | Pressing a gradient handle never focuses it, so arrow keys after a drag move a different point                                                              | packages/ui/src/components/GradientEditor/handleOverlay.tsx:142 (DragPoint, useHandleDrag onStart)                     |     3 |     0 |      1 | low      |
| D10 | Typing a stop position snaps it to a whole percent, though the field displays and the track sets tenths                                                     | packages/ui/src/components/GradientEditor/StopEditor.tsx:36 (StopEditor, position NumberField)                         |     5 |     0 |      1 | medium   |
| D11 | An uncontrolled editor keeps the old selected stop index when `value` changes to a different gradient                                                       | packages/ui/src/components/GradientEditor/useStopSelection.ts:29 (useStopSelection)                                    |     5 |     0 |      1 | low      |
| D12 | GradientEditor does not accept `readOnly` / `readOnlyReason`, which the kit's hold contract requires of a value control's container                         | packages/ui/src/components/GradientEditor/GradientEditor.tsx:21 (GradientEditorProps extends DisableableProps)         |     5 |     0 |      2 | medium   |
| D13 | Hard stops (two stops at the same position) paint as a soft ramp on the stop track instead of a hard edge                                                   | packages/ui/src/components/GradientEditor/GradientStops.tsx:104 (GradientStops, paintTrack)                            |     6 |     0 |      1 | low      |
| D14 | Linear gradient handles can be dropped onto each other, giving a zero-length gradient, while radial enforces a minimum separation                           | packages/ui/src/components/GradientEditor/GradientHandles.tsx:82 (renderForKind, linear DragPoints)                    |     8 |     0 |      1 | low      |
| D15 | Handles in a held (disabled or read-only) overlay still show the grab cursor and accept the press                                                           | packages/ui/src/components/GradientEditor/handleOverlay.module.css:21 (.handle)                                        |     8 |     0 |      1 | low      |
