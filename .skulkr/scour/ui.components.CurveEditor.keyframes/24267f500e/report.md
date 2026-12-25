# ui.components.CurveEditor.keyframes: saturation

Repeated blind reviews of the area `ui.components.CurveEditor.keyframes` (14 files, 1049 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report ui.components.CurveEditor.keyframes` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.44 |    $0.05 |     2.3 |
|   3 | codex  |        9 |   3 |       14 |   8 |   6 |       17.6 |    3.6 |    22.9% | $0.36 |    $0.07 |     1.6 |
|   4 | codex  |        9 |   3 |       17 |   9 |   4 |       24.6 |    7.6 |    23.9% | $0.34 |    $0.08 |     1.7 |
|   5 | codex  |        9 |   1 |       18 |   7 |   5 |       21.9 |    3.9 |    13.6% | $0.34 |    $0.09 |     1.4 |
|   6 | codex  |       18 |   8 |       26 |  14 |   2 |       66.8 |   40.8 |    23.6% | $0.56 |    $0.08 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       27 |       75.2 |   48.2 |    25.2% |       – |
| all sources | Chao2     |         7 |       27 |        6.0 |   48.2 |    25.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                           | where                                                                            | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Undo skips restoring a custom layer whose snapshotted state was undefined, because restoration checks Map.get against undefined rather than Map.has                                                              | packages/ui/src/components/CurveEditor/useLayerHistory.ts:50                     |     – |     0 | low      |
| D2  | Undo skips restoring a layer whose snapshotted state was undefined, because the restore check treats a recorded undefined as a missing entry, leaving the edited layer populated and continuing to an older step | packages/ui/src/components/CurveEditor/useLayerHistory.ts:50                     |     1 |     1 | –        |
| D3  | Keyboard context menus can act on a different mark in the focused layer                                                                                                                                          | packages/ui/src/components/CurveEditor/layerDispatch.ts:45 (dispatchContextMenu) |     2 |     5 | medium   |
| D4  | A stepped easing is drawn and hit-tested as a ramp before each jump                                                                                                                                              | packages/ui/src/components/CurveEditor/keyframeCurve.ts:34 (keyframeSegments)    |     2 |     5 | medium   |
| D5  | Joining neighboring segments drops the start of a jump-start easing                                                                                                                                              | packages/ui/src/components/CurveEditor/keyframeMarks.tsx:159 (keyframeMarks)     |     2 |     1 | medium   |
| D6  | A clipped segment can intercept a press outside the drawn plot                                                                                                                                                   | packages/ui/src/components/CurveEditor/keyframeCurve.ts:69 (keyframeHitAt)       |     2 |     4 | medium   |
| D7  | Nullable custom-layer states cannot preview a cleared value during a gesture                                                                                                                                     | packages/ui/src/components/CurveEditor/useLayerGesture.ts:66 (useLayerGesture)   |     2 |     5 | medium   |
| D8  | Declining an edit after undo discards the redo branch                                                                                                                                                            | packages/ui/src/components/CurveEditor/useLayerHistory.ts:55 (record)            |     2 |     3 | medium   |
| D9  | Coalescing can combine operations targeting different curves                                                                                                                                                     | packages/ui/src/components/CurveEditor/setCurveOp.ts:43 (createSetCurveOp)       |     2 |     2 | medium   |
| D10 | Canceling a point insertion can delete an unrelated point after a concurrent replacement                                                                                                                         | packages/ui/src/components/CurveEditor/pointsPart.ts:74 (addedPoint.write)       |     2 |     3 | medium   |
| D11 | Bézier handles can display outside the effective segment even when playback clamps them                                                                                                                          | packages/ui/src/components/CurveEditor/keyframeEdits.ts:36 (bezierOf)            |     2 |     3 | medium   |
| D12 | Handle marks and curve preview can show different segments during a drag                                                                                                                                         | packages/ui/src/components/CurveEditor/keyframeEdits.ts:172 (withHandleAt)       |     2 |     1 | medium   |
| D13 | Normalizing a reordered key leaves focus on the neighboring key instead of the one that moved                                                                                                                    | packages/ui/src/components/CurveEditor/keyframeMarks.tsx:120 (keyMarks)          |     3 |     1 | medium   |
| D14 | Undoing one layer's edit can discard an independent change made to another layer                                                                                                                                 | packages/ui/src/components/CurveEditor/useLayerHistory.ts:46 (useLayerHistory)   |     3 |     4 | medium   |
| D15 | The clip meant to bound curves horizontally also cuts them off vertically                                                                                                                                        | packages/ui/src/components/CurveEditor/keyframeMarks.tsx:30 (PlotWidth)          |     3 |     3 | low      |
| D16 | Declined edits can evict accepted edits from undo history                                                                                                                                                        | packages/ui/src/components/CurveEditor/useLayerHistory.ts:59 (useLayerHistory)   |     4 |     1 | low      |
| D17 | Unclipped off-range marks are skipped by Tab                                                                                                                                                                     | packages/ui/src/components/CurveEditor/keyframeMarks.tsx:126 (keyMarks)          |     4 |     3 | medium   |
| D18 | Escape ignores a custom null rollback state                                                                                                                                                                      | packages/ui/src/components/CurveEditor/useLayerGesture.ts:66 (useLayerGesture)   |     4 |     2 | medium   |
| D19 | A key drag can preview movement of the wrong key after an upstream insertion                                                                                                                                     | packages/ui/src/components/CurveEditor/keyframeMarks.tsx:156 (keyframeMarks)     |     5 |     1 | medium   |
| D20 | Easing functions with noncanonical endpoints move the curve away from exact keys                                                                                                                                 | packages/ui/src/components/CurveEditor/keyframeCurve.ts:34 (keyframeSegments)    |     6 |     1 | medium   |
| D21 | A zero-width model range hides keys that the plot draws at its center                                                                                                                                            | packages/ui/src/components/CurveEditor/keyframeMarks.tsx:127 (keyMarks)          |     6 |     1 | low      |
| D22 | Keyboard nudges change invisible handle x values on zero-duration segments                                                                                                                                       | packages/ui/src/components/CurveEditor/keyframeEdits.ts:153 (nudgedBezier)       |     6 |     1 | low      |
| D23 | Removing a newly inserted anchor during its drag causes the editor to put it back                                                                                                                                | packages/ui/src/components/CurveEditor/pointsPart.ts:65 (addedPoint)             |     6 |     1 | medium   |
| D24 | A release callback that throws can strand the layer's edit open                                                                                                                                                  | packages/ui/src/components/CurveEditor/useLayerGesture.ts:77 (useLayerGesture)   |     6 |     1 | medium   |
| D25 | Modifier-only updates hand gestures stale pointer modifiers                                                                                                                                                      | packages/ui/src/components/CurveEditor/useLayerGesture.ts:54 (place)             |     6 |     1 | medium   |
| D26 | A controlled refresh can stop a handle drag from updating                                                                                                                                                        | packages/ui/src/components/CurveEditor/keyframeEdits.ts:169 (withHandleAt)       |     6 |     1 | medium   |
| D27 | Closed layer edits can retain an unbounded chain of removed layers                                                                                                                                               | packages/ui/src/components/CurveEditor/layerHost.ts:22 (openLayer)               |     6 |     1 | medium   |
