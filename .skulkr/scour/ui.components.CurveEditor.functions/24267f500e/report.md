# ui.components.CurveEditor.functions: saturation

Repeated blind reviews of the area `ui.components.CurveEditor.functions` (10 files, 999 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D38 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr ledger report ui.components.CurveEditor.functions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       15 |  14 |       15 |  14 |   1 |       37.8 |   22.8 |    76.6% | $0.29 |    $0.02 |     2.7 |
|   3 | codex  |        8 |   1 |       16 |   9 |   6 |       20.5 |    4.5 |    22.5% | $0.32 |    $0.04 |     2.2 |
|   4 | codex  |       11 |   4 |       20 |   9 |   6 |       25.1 |    5.1 |    17.3% | $0.28 |    $0.05 |     2.0 |
|   5 | codex  |        8 |   1 |       21 |   9 |   4 |       29.1 |    8.1 |    16.7% | $0.22 |    $0.05 |     1.7 |
|   6 | codex  |        5 |   5 |       26 |  14 |   4 |       46.4 |   20.4 |    25.6% | $0.31 |    $0.06 |     1.1 |
|   7 | codex  |        6 |   2 |       28 |  12 |   8 |       35.7 |    7.7 |    17.9% | $0.29 |    $0.06 |     1.0 |
|   8 | codex  |        6 |   3 |       31 |  14 |   7 |       43.3 |   12.3 |    20.1% | $0.31 |    $0.07 |     1.0 |
|   9 | codex  |        7 |   1 |       32 |  14 |   5 |       49.4 |   17.4 |    18.9% | $0.32 |    $0.07 |     1.2 |
|  10 | codex  |        8 |   2 |       34 |  14 |   7 |       46.6 |   12.6 |    16.6% | $0.33 |    $0.08 |     1.3 |
|  11 | codex  |        8 |   8 |       42 |  22 |   7 |       73.4 |   31.4 |    24.6% | $0.46 |    $0.07 |     2.0 |
|  12 | codex  |        7 |   1 |       43 |  17 |  13 |       53.2 |   10.2 |    16.4% | $0.48 |    $0.08 |     2.5 |
|  13 | codex  |        8 |   2 |       45 |  18 |   9 |       61.6 |   16.6 |    16.8% | $0.42 |    $0.09 |     2.1 |
|  14 | codex  |        9 |   2 |       47 |  18 |  11 |       60.7 |   13.7 |    15.2% | $0.43 |    $0.10 |     2.0 |
|  15 | codex  |        5 |   1 |       48 |  18 |  12 |       60.6 |   12.6 |    14.5% | $0.42 |    $0.10 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       15.3 |    1.3 |     6.7% |       – |
| all sources | Chao2     |        16 |       48 |       15.0 |   12.7 |    14.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                            | where                                                                                   | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Inserting a strict function anchor can place it beyond the visible plot.                                                          | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:171                       |     1 |     3 | medium   |
| D2  | Dragging outside the plot range can move a fully pinned anchor.                                                                   | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:77 (withAnchorMoved)      |     2 |     4 | medium   |
| D3  | An ordered insertion can place an anchor outside the layer's x clamp.                                                             | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:152 (pressOnCurve)        |     2 |     3 | medium   |
| D4  | Dragging an ordered anchor at the plot edge can move it past its neighbor.                                                        | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:92 (withAnchorMoved)      |     2 |     3 | medium   |
| D5  | Reaching the point limit blocks a curve press that would only grab an existing anchor.                                            | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:105 (onPointerDown)      |     2 |     2 | low      |
| D6  | A key drag can snap to a time outside the pointer's snap radius.                                                                  | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:92 (keyGesture)          |     2 |     1 | medium   |
| D7  | An unreachable snap target can prevent snapping to an in-bounds target.                                                           | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:92 (keyGesture)          |     2 |     4 | medium   |
| D8  | Returning the pointer to its press position during a key drag can still move the key.                                             | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:89 (keyGesture)          |     2 |     3 | medium   |
| D9  | Focus moves to a different key when a controlled consumer declines a reorder.                                                     | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:148 (keyOnKey)           |     2 |     1 | medium   |
| D10 | Editing only a key's value can reorder keys that share a time.                                                                    | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:143 (keyOnKey)           |     2 |     2 | medium   |
| D11 | A drag can edit a different point if the controlled collection changes during the gesture.                                        | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:61 (dragAnchor)          |     2 |     1 | medium   |
| D12 | An invalid projected position can win the anchor proximity test.                                                                  | packages/ui/src/components/CurveEditor/hitTest.ts:28 (hitTestAnchor)                    |     2 |     3 | medium   |
| D13 | Hiding the curve disables the documented clicks for creating initial anchors.                                                     | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:122 (onEmptyPointerDown) |     2 |     4 | low      |
| D14 | A vertical arrow key can move a function anchor sideways when its neighbors are close.                                            | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:190 (withAnchorNudged)    |     2 |     2 | low      |
| D15 | Dragging a handle vertically at a shared key time silently resets its x fraction.                                                 | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:62 (handleGesture)       |     2 |     1 | low      |
| D16 | Curve insertion rejects a valid gap as too crowded.                                                                               | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:121 (crowdedNeighbor)     |     3 |     1 | low      |
| D17 | Empty-space insertion uses a different allowed x range than dragging.                                                             | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:55 (insertPoint)          |     4 |     1 | medium   |
| D18 | Nonfinite projected curve geometry can win a curve hit test anywhere in the plot.                                                 | packages/ui/src/components/CurveEditor/hitTest.ts:71 (hitTestCurve)                     |     4 |     2 | medium   |
| D19 | An open-ended x clamp makes strict point insertion unusable.                                                                      | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:51 (anchorGap)            |     4 |     1 | low      |
| D20 | Releasing a key drag can restore a key removed during the gesture.                                                                | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:86 (keyGesture)          |     4 |     1 | medium   |
| D21 | A function layer at its point limit can intercept presses intended for an editable layer below it.                                | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:55 (hitTest)             |     5 |     1 | medium   |
| D22 | Grabbing a Bézier handle off center makes the handle jump toward the pointer instead of keeping the grab offset.                  | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:114 (handleGesture)      |     6 |     5 | medium   |
| D23 | A drag already in progress can move over to a point that replaced the dragged one in the collection.                              | packages/ui/src/components/CurveEditor/gestureTarget.ts:7 (trackedIndex)                |     6 |     5 | medium   |
| D24 | An upper function layer's curve hit test catches presses meant to delete an anchor on a lower layer.                              | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:115 (hitTest)            |     6 |     1 | medium   |
| D25 | Dragging an endpoint with a pinned x can move it past its neighbor.                                                               | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:108 (withAnchorMoved)     |     6 |     4 | medium   |
| D26 | When the layer sits outside the plot window, clicking empty space adds anchors that cannot be seen.                               | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:191 (withEmptyInsert)     |     6 |     4 | medium   |
| D27 | Returning a key drag to its starting point can still change the key's time.                                                       | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:156 (keyGesture)         |     7 |     2 | medium   |
| D28 | A strict function layer whose x clamp has zero width accepts an empty-space insert at an x that an existing anchor already has.   | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:199 (withEmptyInsert)     |     7 |     3 | medium   |
| D29 | Returning the pointer to the press position during a handle drag previews the handle on the wrong segment.                        | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:125 (handleGesture)      |     8 |     2 | medium   |
| D30 | When the layer's x clamp and the plot range don't overlap, dragging can move an anchor outside the plot.                          | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:106 (withAnchorMoved)     |     8 |     2 | medium   |
| D31 | When a clipped key re-sorts out of view, focus is left on a different key.                                                        | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:108 (followFocus)        |     8 |     1 | medium   |
| D32 | A 1D curve press can insert an anchor whose x duplicates that of a segment endpoint.                                              | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:132 (crowdedNeighbor)     |     9 |     1 | low      |
| D33 | A clipped keyframe curve still selects segments when pressed in the hidden area outside the clip.                                 | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:269 (buildKeyframeLayer) |    10 |     1 | medium   |
| D34 | A second arrow press before the next frame edits the wrong key after a reorder, because focus has not yet followed the moved key. | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:104 (followFocus)        |    10 |     1 | medium   |
| D35 | Dragging an anchor on a strict curve can leave two anchors at the same x.                                                         | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:96 (orderedX)             |    11 |     4 | medium   |
| D36 | Negligible horizontal pointer travel during a vertical drag can change an anchor's x.                                             | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:63 (dragAnchor)          |    11 |     4 | medium   |
| D37 | Making a function layer noninteractive mid-drag still commits the drag.                                                           | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:60 (dragAnchor)          |    11 |     2 | medium   |
| D38 | A keyframe gesture loses a copied key after it has already followed a list resize.                                                | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:68 (keyTracker)          |    11 |     5 | medium   |
| D39 | A click without pointer travel can overwrite a live keyframe update.                                                              | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:78 (settleDrag)          |    11 |     2 | medium   |
| D40 | A declined key nudge can transfer focus to another key on a later render.                                                         | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:122 (settleFocus)        |    11 |     5 | medium   |
| D41 | A drag whose function anchor went missing can resume on a different anchor.                                                       | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:62 (dragAnchor)          |    11 |     5 | medium   |
| D42 | Descending 1D anchors cannot be dragged in x, and new anchors are inserted in the wrong order.                                    | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:94 (orderedX)             |    11 |     2 | medium   |
| D43 | An unsettled focus request retains an unmounted editor's SVG                                                                      | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:135 (FocusFollow)        |    12 |     2 | low      |
| D44 | ArrowLeft can move a function anchor right after its bounds change.                                                               | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:236 (withAnchorNudged)    |    13 |     1 | medium   |
| D45 | A declined reorder can move focus to a different key that already sits at the proposed position.                                  | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:125 (settleFocus)        |    13 |     2 | medium   |
| D46 | A blocked nearest curve segment can mask a nearby segment where an anchor could be inserted.                                      | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:112 (hitTest)            |    14 |     1 | low      |
| D47 | A held Bézier handle drag can overwrite a replacement easing that has no handles.                                                 | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:156 (handleGesture)      |    14 |     1 | medium   |
| D48 | Dragging a function anchor on a collapsed plot axis overwrites its hidden coordinate.                                             | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:63 (dragAnchor)          |    15 |     1 | medium   |
