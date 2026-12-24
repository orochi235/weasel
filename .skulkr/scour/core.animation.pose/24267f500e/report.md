# core.animation.pose: saturation

Repeated blind reviews of the area `core.animation.pose` (6 files, 1093 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report core.animation.pose` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.22 |     0.1 |
|   3 | codex  |        6 |   6 |        7 |   7 |   0 |       21.0 |   14.0 |    85.7% | $0.19 |    $0.06 |     0.3 |
|   4 | codex  |       18 |  14 |       21 |  17 |   4 |       48.1 |   27.1 |    58.8% | $0.58 |    $0.05 |     4.0 |
|   5 | codex  |        9 |   2 |       23 |  15 |   5 |       41.0 |   18.0 |    37.8% | $0.34 |    $0.06 |     1.7 |
|   6 | codex  |       14 |   3 |       26 |  13 |   7 |       36.1 |   10.1 |    22.3% | $0.37 |    $0.07 |     2.0 |
|   7 | codex  |        9 |   1 |       27 |  13 |   6 |       39.1 |   12.1 |    20.1% | $0.39 |    $0.08 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       26 |       35.6 |    9.6 |    17.5% |       – |
| all sources | Chao2     |        31 |       30 |        7.0 |   18.1 |    24.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                                            | where                                                                 | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | A canceled glide won't restart while an unrelated transition animates the same key, so the node stays short of its slot                                                                                                           | packages/core/src/animation/reflow.ts:155 (onCourse)                  |     2 |     1 | low      |
| D2  | A rejected tween (e.g. ms NaN) still writes and records its destination pose, because the transform is recorded before the animator validates and throws                                                                          | packages/core/src/animation/poseHelpers.ts:110 (tweenPose)            |     – |     0 | medium   |
| D3  | Reflow transitions sharing an animator derive tween keys from node ID alone, so disposing one cancels the other's glide for the same ID and leaves a stale override                                                               | packages/core/src/animation/reflow.ts:49                              |     – |     0 | medium   |
| D4  | scenePoseTarget's shape check reads the caller's descriptor instead of the one the target was built with                                                                                                                          | packages/core/src/animation/poseTarget.ts:205 (scenePoseTarget)       |     – |     0 | –        |
| D5  | With two scenes sharing an animator and a node ID, another scene's active glide makes onCourse treat a canceled lerp-only glide as still running, so retrying the same destination leaves the node frozen at an intermediate pose | packages/core/src/animation/reflow.ts:154 (onCourse)                  |     3 |     1 | medium   |
| D6  | Loading a snapshot leaves the reflow controller's glides map stale, so a reused node ID stays at its loaded pose for a previously reached slot, or glides from the old node's pose for a different slot                           | packages/core/src/animation/reflow.ts:199                             |     3 |     2 | medium   |
| D7  | A pose write filtered out by the transition predicate leaves an older transition in control, so the old glide keeps moving toward the previous destination and then snaps to the action's result                                  | packages/core/src/animation/poseTransition.ts:71                      |     3 |     4 | medium   |
| D8  | Undoing a tween with a curved geometry.lerp takes a different route, because the reverse leg evaluates the interpolator on the current pose and undo destination instead of sampling the original curve backward                  | packages/core/src/animation/rewind.ts:81                              |     3 |     4 | medium   |
| D9  | Undo or redo of a rewinding move resets its playback speed to normal, because the reversal starts a new handle without carrying over the previous leg's time scale                                                                | packages/core/src/animation/rewind.ts:95                              |     3 |     5 | medium   |
| D10 | A target-backed tween with an invalid easing throws only after the transform op has been applied, leaving the node at the destination with an undo entry recorded                                                                 | packages/core/src/animation/poseHelpers.ts:113 (tweenPose)            |     3 |     1 | medium   |
| D11 | Rewind ends immediately on an initial easing plateau even with travel still pending                                                                                                                                               | packages/core/src/animation/rewind.ts:72 (rewindingTween)             |     4 |     1 | low      |
| D12 | A direct animation can still target a node after it has been deleted                                                                                                                                                              | packages/core/src/animation/poseTarget.ts:208 (scenePoseTarget)       |     4 |     1 | medium   |
| D13 | Turning the pose transition seat off can leave an old ghost over a restored node                                                                                                                                                  | packages/core/src/animation/poseTransition.ts:93 (usePoseTransition)  |     4 |     3 | medium   |
| D14 | Pose targets lose axis names and quaternion rotation blocks                                                                                                                                                                       | packages/core/src/animation/poseTarget.ts:54 (liveAxes)               |     4 |     2 | medium   |
| D15 | A running pose animation can reattach itself after the scene loads a replacement node                                                                                                                                             | packages/core/src/animation/poseTarget.ts:118 (build)                 |     4 |     2 | medium   |
| D16 | A spring can record and apply a transform before rejecting its start pose                                                                                                                                                         | packages/core/src/animation/poseHelpers.ts:174 (springPose)           |     4 |     4 | medium   |
| D17 | The per-frame pose fallback records history even with recordOp disabled, in both tweenPose and springPose                                                                                                                         | packages/core/src/animation/poseHelpers.ts:147 (tweenPose)            |     4 |     1 | medium   |
| D18 | Changing the command stream of an animated path can strand a stale pose override                                                                                                                                                  | packages/core/src/animation/reflow.ts:148 (run)                       |     4 |     4 | medium   |
| D19 | Canceling a departure through its animation key can leave a ghost indefinitely                                                                                                                                                    | packages/core/src/animation/reflow.ts:142 (run)                       |     4 |     3 | medium   |
| D20 | Redo during rewind does not recognize a destination snapped by the scene                                                                                                                                                          | packages/core/src/animation/rewind.ts:44 (holds)                      |     4 |     1 | medium   |
| D21 | Coalesced animation history can bypass rewind entirely                                                                                                                                                                            | packages/core/src/animation/poseHelpers.ts:80 (recordTransformOp)     |     4 |     2 | medium   |
| D22 | Rewinding one additive tween cancels every other animation on its target                                                                                                                                                          | packages/core/src/animation/rewind.ts:95 (rewindingTween)             |     4 |     4 | medium   |
| D23 | Playing a forward rewind leg backward can call arrival at the wrong end                                                                                                                                                           | packages/core/src/animation/rewind.ts:90 (rewindingTween)             |     4 |     1 | low      |
| D24 | Changing reflow geometry mixes the old axis mapping with the new interpolation                                                                                                                                                    | packages/core/src/animation/reflowGlide.ts:61 (animateGlide)          |     4 |     2 | medium   |
| D25 | Reflow keeps an animator tick listener subscribed after its preview glides have completed                                                                                                                                         | packages/core/src/animation/reflow.ts:142 (makeGlides)                |     5 |     2 | low      |
| D26 | Removing a group leaves its descendants' pose-transition glides running                                                                                                                                                           | packages/core/src/animation/poseTransition.ts:65 (bindPoseTransition) |     5 |     1 | medium   |
| D27 | A retargeted fallback spring loses its velocity                                                                                                                                                                                   | packages/core/src/animation/reflowGlide.ts:74 (animateGlide)          |     6 |     1 | low      |
| D28 | Undo of a linear tween given an explicit visual start fails to retrace the tween's path                                                                                                                                           | packages/core/src/animation/rewind.ts:69 (rewindingTween)             |     6 |     1 | medium   |
| D29 | A topology edit leaves the active pose target unusable until a later frame                                                                                                                                                        | packages/core/src/animation/poseTarget.ts:208 (scenePoseTarget)       |     6 |     1 | medium   |
| D30 | Redo after a partial rewind can miss the original trajectory                                                                                                                                                                      | packages/core/src/animation/rewind.ts:85 (rewindingTween)             |     7 |     1 | medium   |
