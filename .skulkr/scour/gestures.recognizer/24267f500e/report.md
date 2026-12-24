# gestures.recognizer: saturation

Repeated blind reviews of the area `gestures.recognizer` (8 files, 925 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.29. `skulkr scour report gestures.recognizer` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.15 |    $0.15 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.30 |    $0.07 |     1.2 |
|   3 | codex  |        4 |   1 |        7 |   4 |   3 |        8.8 |    1.8 |    22.9% | $0.26 |    $0.10 |     0.8 |
|   4 | codex  |        4 |   0 |        7 |   2 |   3 |        7.5 |    0.5 |     7.1% | $0.32 |    $0.15 |     1.2 |
|   5 | codex  |        6 |   2 |        9 |   4 |   1 |       11.4 |    2.4 |    17.8% | $0.28 |    $0.15 |     0.9 |
|   6 | codex  |        4 |   0 |        9 |   3 |   1 |       10.3 |    1.3 |    11.0% | $0.26 |    $0.17 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |        9 |       10.3 |    1.3 |    11.3% |       – |
| claude      | Chao2     |         4 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        11 |       10 |        6.0 |    2.7 |    15.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                       | where                                                                                                                            | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A release that is the first sample past the drag threshold still dispatches a click (or opens the context menu) from the buffered press                                                                      | packages/gestures/src/recognizer/pointerRecognizer.ts:280                                                                        |     1 |     1 | medium   |
| D2  | routeGestureForSpecKind looks up a plain object, so inherited keys (e.g. `toString`, `constructor`) resolve as spec kinds                                                                                    | packages/gestures/src/grammar/specKinds.ts:36 (routeGestureForSpecKind)                                                          |     – |     0 | low      |
| D3  | A lifted finger's original position stays in the multi-touch episode's map, so a reused pointer ID is measured from the old finger's position and a stationary replacement finger can invalidate a brief tap | packages/gestures/src/recognizer/multiTouch.ts (join, moved); packages/gestures/src/recognizer/pointerRecognizer.ts (liftFinger) |     1 |     1 | low      |
| D4  | An older input timestamp qualifies as a second click                                                                                                                                                         | packages/gestures/src/recognizer/click.ts:51 (composeClick)                                                                      |     2 |     4 | low      |
| D5  | Moves without a world point leave the held client position stale                                                                                                                                             | packages/gestures/src/recognizer/pointerRecognizer.ts:274 (move)                                                                 |     2 |     5 | medium   |
| D6  | A pinch whose initial centroid cannot map never starts when it becomes mappable                                                                                                                              | packages/gestures/src/recognizer/pointerRecognizer.ts:289 (move)                                                                 |     2 |     4 | medium   |
| D7  | Reset during the press callback can leave a long-press timer armed                                                                                                                                           | packages/gestures/src/recognizer/pointerRecognizer.ts:257 (press)                                                                |     2 |     3 | medium   |
| D8  | The hold timer can fire for a replacement press after notifying the observer                                                                                                                                 | packages/gestures/src/recognizer/longPressHold.ts:58 (createLongPressHold.arm)                                                   |     2 |     3 | low      |
| D9  | A native hold can still dispatch after its observer clears the pointer                                                                                                                                       | packages/gestures/src/recognizer/pointerRecognizer.ts:166 (takeHolds)                                                            |     3 |     1 | low      |
| D10 | A pen tap and a mouse click can compose one double click                                                                                                                                                     | packages/gestures/src/recognizer/click.ts:51 (composeClick)                                                                      |     5 |     1 | medium   |
| D11 | The multitouch tap hold limit changes after the fingers land                                                                                                                                                 | packages/gestures/src/recognizer/pointerRecognizer.ts:305 (release)                                                              |     5 |     2 | low      |
