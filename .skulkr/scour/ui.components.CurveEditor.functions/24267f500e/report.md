# ui.components.CurveEditor.functions: saturation

Repeated blind reviews of the area `ui.components.CurveEditor.functions` (9 files, 999 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.4%). The next defect should cost about $0.10. `skulkr scour report ui.components.CurveEditor.functions` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       21 |       29.4 |    8.4 |    17.4% |       – |
| all sources | Chao2     |         6 |       21 |        5.0 |    8.4 |    17.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                             | where                                                                                   | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Inserting a strict function anchor can place it beyond the visible plot.                           | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:171                       |     1 |     3 | medium   |
| D2  | Dragging outside the plot range can move a fully pinned anchor.                                    | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:77 (withAnchorMoved)      |     2 |     4 | medium   |
| D3  | An ordered insertion can place an anchor outside the layer's x clamp.                              | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:152 (pressOnCurve)        |     2 |     3 | medium   |
| D4  | Dragging an ordered anchor at the plot edge can move it past its neighbor.                         | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:92 (withAnchorMoved)      |     2 |     3 | medium   |
| D5  | Reaching the point limit blocks a curve press that would only grab an existing anchor.             | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:105 (onPointerDown)      |     2 |     2 | low      |
| D6  | A key drag can snap to a time outside the pointer's snap radius.                                   | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:92 (keyGesture)          |     2 |     1 | medium   |
| D7  | An unreachable snap target can prevent snapping to an in-bounds target.                            | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:92 (keyGesture)          |     2 |     4 | medium   |
| D8  | Returning the pointer to its press position during a key drag can still move the key.              | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:89 (keyGesture)          |     2 |     3 | medium   |
| D9  | Focus moves to a different key when a controlled consumer declines a reorder.                      | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:148 (keyOnKey)           |     2 |     1 | medium   |
| D10 | Editing only a key's value can reorder keys that share a time.                                     | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:143 (keyOnKey)           |     2 |     2 | medium   |
| D11 | A drag can edit a different point if the controlled collection changes during the gesture.         | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:61 (dragAnchor)          |     2 |     1 | medium   |
| D12 | An invalid projected position can win the anchor proximity test.                                   | packages/ui/src/components/CurveEditor/hitTest.ts:28 (hitTestAnchor)                    |     2 |     3 | medium   |
| D13 | Hiding the curve disables the documented clicks for creating initial anchors.                      | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:122 (onEmptyPointerDown) |     2 |     4 | low      |
| D14 | A vertical arrow key can move a function anchor sideways when its neighbors are close.             | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:190 (withAnchorNudged)    |     2 |     2 | low      |
| D15 | Dragging a handle vertically at a shared key time silently resets its x fraction.                  | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:62 (handleGesture)       |     2 |     1 | low      |
| D16 | Curve insertion rejects a valid gap as too crowded.                                                | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:121 (crowdedNeighbor)     |     3 |     1 | low      |
| D17 | Empty-space insertion uses a different allowed x range than dragging.                              | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:55 (insertPoint)          |     4 |     1 | medium   |
| D18 | Nonfinite projected curve geometry can win a curve hit test anywhere in the plot.                  | packages/ui/src/components/CurveEditor/hitTest.ts:71 (hitTestCurve)                     |     4 |     2 | medium   |
| D19 | An open-ended x clamp makes strict point insertion unusable.                                       | packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:51 (anchorGap)            |     4 |     1 | low      |
| D20 | Releasing a key drag can restore a key removed during the gesture.                                 | packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:86 (keyGesture)          |     4 |     1 | medium   |
| D21 | A function layer at its point limit can intercept presses intended for an editable layer below it. | packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:55 (hitTest)             |     5 |     1 | medium   |
