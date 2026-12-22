# ui.components.CurveEditor.views: saturation

Repeated blind reviews of the area `ui.components.CurveEditor.views` (12 files, 1167 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D24 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report ui.components.CurveEditor.views` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        7 |   7 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.28 |    $0.04 |     1.7 |
|   3 | codex  |        9 |   3 |       10 |   4 |   6 |       10.9 |    0.9 |    10.0% | $0.33 |    $0.06 |     1.9 |
|   4 | codex  |        8 |   5 |       15 |   9 |   3 |       25.1 |   10.1 |    30.7% | $0.26 |    $0.06 |     1.4 |
|   5 | codex  |        6 |   1 |       16 |   8 |   5 |       21.1 |    5.1 |    20.3% | $0.23 |    $0.07 |     1.8 |
|   6 | codex  |        9 |   4 |       20 |  10 |   5 |       28.3 |    8.3 |    21.4% | $0.24 |    $0.07 |     2.0 |
|   7 | codex  |        6 |   6 |       26 |  16 |   5 |       47.9 |   21.9 |    32.2% | $0.40 |    $0.07 |     1.7 |
|   8 | codex  |        6 |   3 |       29 |  16 |   8 |       43.0 |   14.0 |    27.5% | $0.33 |    $0.07 |     1.6 |
|   9 | codex  |        4 |   2 |       31 |  16 |  10 |       42.4 |   11.4 |    25.2% | $0.37 |    $0.08 |     1.5 |
|  10 | codex  |        5 |   2 |       33 |  17 |   9 |       47.5 |   14.5 |    25.4% | $0.33 |    $0.08 |     1.4 |
|  11 | codex  |        6 |   1 |       34 |  17 |   7 |       52.8 |   18.8 |    23.8% | $0.35 |    $0.09 |     1.5 |
|  12 | codex  |        6 |   2 |       36 |  18 |   7 |       57.2 |   21.2 |    23.3% | $0.36 |    $0.10 |     1.4 |
|  13 | codex  |        6 |   0 |       36 |  18 |   5 |       65.9 |   29.9 |    22.1% | $0.34 |    $0.11 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       16 |       40.0 |   24.0 |    19.6% |       – |
| all sources | Chao2     |        14 |       36 |       13.0 |   30.1 |    22.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                               | where                                                                                                          | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A synchronous press preview becomes the baseline for cancel, commit, and undo                                        | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:127 (onSvgPointerDown)                           |     2 |     5 | medium   |
| D2  | Held anchors can still advertise a grab or show the wrong disabled cursor                                            | packages/ui/src/components/CurveEditor/CurveEditor.module.css:18 (held cursor rules)                           |     2 |     4 | low      |
| D3  | The partition grip takes presses on the seam anchors at mid-height                                                   | packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:106 (createPartitionLayer)               |     2 |     1 | medium   |
| D4  | Moving the rim seam can reverse the spline's anchor order                                                            | packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:161 (moveSeam)                           |     2 |     4 | medium   |
| D5  | The plot takes the undo shortcut from an embedded text input                                                         | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:133 (onSvgKeyDown)                               |     2 |     2 | medium   |
| D6  | Removing the active layer leaves the editor in a drag until another pointer event                                    | packages/ui/src/components/CurveEditor/CustomLayer.tsx:44 (CustomLayer registration cleanup)                   |     2 |     3 | medium   |
| D7  | The live function control accepts a path that doubles back in x                                                      | packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:28 (Interactive)                                |     2 |     2 | low      |
| D8  | Cancel can leave the last preview applied when a move and cancellation are batched                                   | packages/ui/src/components/CurveEditor/CurveEditor.tsx:103 (handleLayerChange)                                 |     3 |     1 | medium   |
| D9  | A reasoned hold leaves nested kit controls interactive                                                               | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:193 (LayeredCurveEditor)                         |     3 |     1 | medium   |
| D10 | Empty-plot insertion bubbles the press to a competing parent handler                                                 | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:123 (onSvgPointerDown)                           |     3 |     2 | medium   |
| D11 | Keyboard context menus miss the focused curve anchor                                                                 | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:159 (onSvgContextMenu)                           |     4 |     1 | medium   |
| D12 | CurveEditor commits raw drag points after the caller normalized them                                                 | packages/ui/src/components/CurveEditor/CurveEditor.tsx:100 (CurveEditor)                                       |     4 |     2 | medium   |
| D13 | A key already handled by a child can still edit the curve                                                            | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:133 (onSvgKeyDown)                               |     4 |     3 | medium   |
| D14 | The RimContour partition jumps when grabbed off center                                                               | packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:111 (createPartitionLayer.onPointerDown) |     4 |     2 | low      |
| D15 | RimContour undo rolls back an unrelated width control change                                                         | packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:168 (RimContourDemo)                     |     4 |     1 | low      |
| D16 | A refused read-only edit can erase redo history.                                                                     | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:99 (settleEdit)                                  |     5 |     1 | medium   |
| D17 | An unchanged one-shot edit can leave an input preview open                                                           | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:98 (settleEdit)                                  |     6 |     1 | medium   |
| D18 | Changing the bevel-width control can move the seam past a spline anchor                                              | packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:135 (seamBounds)                         |     6 |     1 | medium   |
| D19 | The point plotter controls can collapse an axis and hide every point                                                 | packages/ui/src/components/CurveEditor/CurveEditor.pointPlotter.stories.tsx:27 (Interactive)                   |     6 |     1 | low      |
| D20 | Clicking outside the drawn plot can add a point at its edge                                                          | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:121 (onSvgPointerDown)                           |     6 |     1 | medium   |
| D21 | Locked anchors take on the draggable hover fill                                                                      | packages/ui/src/components/CurveEditor/CurveEditor.module.css:42 (.anchor:hover)                               |     7 |     4 | low      |
| D22 | The interpolation control remains enabled while the function constraint overrides it                                 | packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:68 (meta.argTypes.interpolation)                |     7 |     3 | low      |
| D23 | A rejected drag can report a value the consumer never accepted                                                       | packages/ui/src/components/CurveEditor/CurveEditor.tsx:146 (handleLayerCommit)                                 |     7 |     1 | medium   |
| D24 | Keyboard context menus hit the upper curve instead of the focused anchor                                             | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:166 (onSvgContextMenu)                           |     7 |     5 | medium   |
| D25 | A context menu already handled by a child can also delete a curve point                                              | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:164 (onSvgContextMenu)                           |     7 |     5 | medium   |
| D26 | Space can scroll the page during a keyframe drag                                                                     | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:144 (onSvgKeyDown)                               |     7 |     1 | low      |
| D27 | A drag draws the old point list after the owner replaces it                                                          | packages/ui/src/components/CurveEditor/CurveEditor.tsx:122 (CurveEditor)                                       |     8 |     5 | medium   |
| D28 | The plot consumes undo even when its history has no step                                                             | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:150 (onSvgKeyDown)                               |     8 |     3 | medium   |
| D29 | Undo can restore unsorted points after the story switches to an ordered curve                                        | packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:37 (Interactive)                                |     8 |     1 | low      |
| D30 | Disabling a read-only editor leaves its admitted drag running                                                        | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:130 (LayeredCurveEditor)                         |     9 |     3 | medium   |
| D31 | The derivative story draws a nonzero slope at a stationary peak                                                      | packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:21 (numericalDerivative)                 |     9 |     1 | low      |
| D32 | The bevel width control offers values the story cannot initialize                                                    | packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:247 (RimContour)                         |    10 |     3 | low      |
| D33 | Read-only presses can commit edits through layer callbacks                                                           | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:102 (LayeredCurveEditor)                         |    10 |     1 | medium   |
| D34 | Keyboard context menus fail when the editor is rendered into an iframe portal                                        | packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:76 (menuPoint)                                   |    11 |     1 | low      |
| D35 | Replacing a function layer's interaction rules mid-drag leaves the old rules active for the rest of the drag         | packages/ui/src/components/CurveEditor/CustomLayer.tsx:55 (CustomLayer)                                        |    12 |     1 | medium   |
| D36 | Switching on the function constraint in the story keeps vertical segments, so the curve is still not a function of x | packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:35 (Interactive)                                |    12 |     1 | low      |
