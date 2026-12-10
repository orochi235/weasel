# ui.components.GradientEditor: saturation

Repeated blind reviews of the area `ui.components.GradientEditor` (14 files, 1198 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.51. `skulkr scour report ui.components.GradientEditor` rewrites this file from the ledger.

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
|   9 | claude |        2 |   1 |       16 |   9 |   4 |       25.0 |    9.0 |    28.9% | $1.60 |    $0.64 |     3.9 |
|  10 | claude |        2 |   1 |       17 |   9 |   5 |       24.3 |    7.3 |    26.7% | $1.35 |    $0.68 |     3.1 |
|  11 | claude |        2 |   1 |       18 |  10 |   4 |       29.4 |   11.4 |    28.9% | $0.80 |    $0.69 |     2.4 |
|  12 | claude |        2 |   0 |       18 |  10 |   3 |       33.3 |   15.3 |    27.9% | $0.75 |    $0.73 |     2.4 |
|  13 | claude |        2 |   1 |       19 |  11 |   3 |       37.6 |   18.6 |    29.2% | $1.15 |    $0.75 |     3.7 |
|  14 | claude |        1 |   0 |       19 |  10 |   4 |       30.6 |   11.6 |    25.5% | $1.93 |    $0.86 |     5.6 |
|  15 | claude |        2 |   0 |       19 |  10 |   4 |       30.7 |   11.7 |    24.3% | $1.55 |    $0.94 |     3.8 |
|  16 | claude |        2 |   0 |       19 |  10 |   4 |       30.7 |   11.7 |    23.2% | $1.02 |    $0.99 |     3.5 |
|  17 | codex  |        1 |   1 |       20 |  11 |   4 |       34.2 |   14.2 |    25.1% | $0.01 |    $0.94 |     0.1 |
|  18 | codex  |       14 |  10 |       30 |  20 |   5 |       67.8 |   37.8 |    34.7% | $0.44 |    $0.64 |     3.2 |
|  19 | codex  |       13 |   1 |       31 |  12 |  14 |       35.9 |    4.9 |    15.4% | $0.32 |    $0.63 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        19 |       31 |       19.0 |   28.2 |    47.6% |       – |
| codex × claude | Chapman   |         – |       31 |       59.2 |   28.2 |        – |       5 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                                                                                  | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A fractional in-range controlled selectedStop passes the bounds check and crashes StopEditor on an undefined stop instead of falling back to the first stop        | packages/ui/src/components/GradientEditor/useStopSelection.ts:31                                                                       |     1 |     1 |      0 | low      |
| D2  | Releasing a dragged handle at its starting value emits neither commit nor cancel, leaving an open preview/edit transaction                                         | packages/ui/src/components/GradientEditor/handleOverlay.tsx:57                                                                         |     1 |     1 |      1 | medium   |
| D3  | Read-only handles put aria-readonly on role="button", an attribute that role does not support                                                                      | packages/ui/src/components/GradientEditor/handleOverlay.tsx:84 (HandleOverlay), spread at :188 (DragPoint)                             |     2 |     0 |      3 | low      |
| D4  | An add or removal that lands calls onSelectionChange twice with the same index, once from the focus-after-commit callback and once from the track's onFocus        | packages/ui/src/components/GradientEditor/GradientStops.tsx:67 (useFocusAfterCommit callback) and :123 (track onFocus)                 |     2 |     0 |      5 | low      |
| D5  | Focus and selection after an add or remove are lost when the caller applies onChange after the next render                                                         | packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:22 (useFocusAfterCommit effect)                                       |     2 |     2 |      7 | medium   |
| D6  | A keyboard step on one handle while another handle is being dragged overwrites the shared edit session                                                             | packages/ui/src/components/GradientEditor/handleOverlay.tsx:160 (DragPoint onKeyDown)                                                  |     2 |     0 |      2 | low      |
| D7  | Pressing Delete on a handle during a drag removes the stop, and releasing the drag then restores it                                                                | packages/ui/src/components/GradientEditor/GradientStops.tsx:126 (track onKeyDown)                                                      |     2 |     2 |      3 | medium   |
| D8  | Dragging an unselected stop off the track gives the selection to the stop that was selected before, not to the removed stop's neighbor                             | packages/ui/src/components/GradientEditor/GradientStops.tsx:135 (onRemoveThumb → useStopSelection.afterRemoval)                        |     3 |     0 |      1 | low      |
| D9  | Pressing a gradient handle never focuses it, so arrow keys after a drag move a different point                                                                     | packages/ui/src/components/GradientEditor/handleOverlay.tsx:142 (DragPoint, useHandleDrag onStart)                                     |     3 |     0 |      1 | low      |
| D10 | Typing a stop position snaps it to a whole percent, though the field displays and the track sets tenths                                                            | packages/ui/src/components/GradientEditor/StopEditor.tsx:36 (StopEditor, position NumberField)                                         |     5 |     0 |      1 | medium   |
| D11 | An uncontrolled editor keeps the old selected stop index when `value` changes to a different gradient                                                              | packages/ui/src/components/GradientEditor/useStopSelection.ts:29 (useStopSelection)                                                    |     5 |     0 |      1 | low      |
| D12 | GradientEditor does not accept `readOnly` / `readOnlyReason`, which the kit's hold contract requires of a value control's container                                | packages/ui/src/components/GradientEditor/GradientEditor.tsx:21 (GradientEditorProps extends DisableableProps)                         |     5 |     0 |      2 | medium   |
| D13 | Hard stops (two stops at the same position) paint as a soft ramp on the stop track instead of a hard edge                                                          | packages/ui/src/components/GradientEditor/GradientStops.tsx:104 (GradientStops, paintTrack)                                            |     6 |     1 |      1 | low      |
| D14 | Linear gradient handles can be dropped onto each other, giving a zero-length gradient, while radial enforces a minimum separation                                  | packages/ui/src/components/GradientEditor/GradientHandles.tsx:82 (renderForKind, linear DragPoints)                                    |     8 |     0 |      1 | low      |
| D15 | Handles in a held (disabled or read-only) overlay still show the grab cursor and accept the press                                                                  | packages/ui/src/components/GradientEditor/handleOverlay.module.css:21 (.handle)                                                        |     8 |     0 |      1 | low      |
| D16 | Two handle drags at once share one edit record, so canceling them leaves the first drag's preview applied                                                          | packages/ui/src/components/GradientEditor/handleOverlay.tsx:57 (useOverlayEdit)                                                        |     9 |     2 |      5 | medium   |
| D17 | Removing a stop below the selected one renders one frame with the wrong stop selected, because the selection index is corrected only in an effect after the render | packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:37 (useEffect), with GradientStops.tsx:111 (removed)                  |    10 |     0 |      1 | low      |
| D18 | Shift+ArrowDown on a small radial radius handle grows the radius instead of shrinking it                                                                           | packages/ui/src/components/GradientEditor/GradientHandles.tsx:110 (renderForKind, radial radius DragPoint onDrag)                      |    11 |     0 |      1 | low      |
| D19 | A hold (disabled or read-only) that begins mid-drag never closes the overlay's edit, so the preview is never reverted and arrow keys on every point stay dead      | packages/ui/src/components/GradientEditor/handleOverlay.tsx:155 (DragPoint)                                                            |    13 |     0 |      2 | medium   |
| D20 | A delayed stop commit can steal keyboard focus back from another control.                                                                                          | packages/ui/src/components/GradientEditor/GradientStops.tsx:96 and packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:41 |    17 |     2 |      0 | low      |
| D21 | A declined stop edit leaves a pending selection change that can apply during a later unrelated edit.                                                               | packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:41 (useFocusAfterCommit)                                              |    18 |     2 |      0 | low      |
| D22 | Canceling an opacity drag can permanently change the stop color.                                                                                                   | packages/ui/src/components/GradientEditor/GradientStops.tsx:178 (GradientStops)                                                        |    18 |     2 |      0 | medium   |
| D23 | Changing selection mid-drag can redirect an opacity edit to another stop.                                                                                          | packages/ui/src/components/GradientEditor/GradientStops.tsx:176 (GradientStops)                                                        |    18 |     2 |      0 | medium   |
| D24 | A stop drag can commit after the editor becomes read-only.                                                                                                         | packages/ui/src/components/GradientEditor/GradientStops.tsx:157 (GradientStops)                                                        |    18 |     1 |      0 | medium   |
| D25 | Changing gradient kind while a handle's pointer is down can repurpose the active handle.                                                                           | packages/ui/src/components/GradientEditor/GradientHandles.tsx:64 (GradientHandles)                                                     |    18 |     2 |      0 | medium   |
| D26 | The radial handle uses the wrong screen direction when enforcing its minimum radius.                                                                               | packages/ui/src/components/GradientEditor/GradientHandles.tsx:103 (renderForKind)                                                      |    18 |     2 |      0 | low      |
| D27 | Touch scrolling can cancel a geometry handle drag.                                                                                                                 | packages/ui/src/components/GradientEditor/handleOverlay.module.css:21 (.handle)                                                        |    18 |     2 |      0 | medium   |
| D28 | The gradient checker fills the entire curved slider box.                                                                                                           | packages/ui/src/components/GradientEditor/GradientStops.tsx:55 (stopTrack)                                                             |    18 |     1 |      0 | low      |
| D29 | Removing a stop in a shadow tree can leave focus on the wrong stop.                                                                                                | packages/ui/src/components/GradientEditor/GradientStops.tsx:118 (GradientStops)                                                        |    18 |     2 |      0 | low      |
| D30 | An open portal for a registered editor can continue editing a disabled gradient.                                                                                   | packages/ui/src/components/GradientEditor/GradientEditor.tsx:142 (renderBody)                                                          |    18 |     2 |      0 | medium   |
| D31 | Dropping a conic gradient handle on its center resets the angle to zero.                                                                                           | packages/ui/src/components/GradientEditor/GradientHandles.tsx:150 (renderForKind)                                                      |    19 |     1 |      0 | low      |
