# editing.tools: saturation

Repeated blind reviews of the area `editing.tools` (38 files, 1857 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D27 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report editing.tools` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | codex  |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.14 |    $0.10 |     0.1 |
|   3 | codex  |        2 |   2 |        5 |   5 |   0 |       11.7 |    6.7 |    80.0% | $0.14 |    $0.09 |     0.2 |
|   4 | codex  |       10 |   8 |       13 |  11 |   2 |       35.7 |   22.7 |    65.4% | $0.44 |    $0.07 |     2.7 |
|   5 | codex  |       12 |   4 |       17 |   9 |   6 |       22.4 |    5.4 |    25.0% | $0.38 |    $0.07 |     2.5 |
|   6 | codex  |       12 |   3 |       20 |  10 |   4 |       30.4 |   10.4 |    22.7% | $0.47 |    $0.09 |     2.7 |
|   7 | codex  |       12 |   3 |       23 |  12 |   3 |       43.6 |   20.6 |    22.2% | $0.38 |    $0.09 |     2.3 |
|   8 | codex  |        6 |   6 |       29 |  18 |   3 |       76.3 |   47.3 |    30.7% | $0.44 |    $0.09 |     2.0 |
|   9 | codex  |        7 |   2 |       31 |  15 |   8 |       43.5 |   12.5 |    21.0% | $0.38 |    $0.09 |     1.4 |
|  10 | codex  |        8 |   4 |       35 |  19 |   4 |       75.6 |   40.6 |    25.6% | $0.37 |    $0.09 |     1.4 |
|  11 | codex  |        7 |   2 |       37 |  21 |   3 |      103.8 |   66.8 |    26.2% | $0.42 |    $0.10 |     1.7 |
|  12 | codex  |        7 |   1 |       38 |  21 |   4 |       88.5 |   50.5 |    23.9% | $0.39 |    $0.11 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       29.4 |   14.4 |    24.4% |       – |
| all sources | Chao2     |        12 |       38 |       12.0 |   50.5 |    23.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                     | where                                                                                                     | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Silhouette picking's fast bound expands only by pick tolerance, so clicks on visible stroke outside the pose box miss                                                      | packages/editing/src/tools/select/adapterPointQuery.ts:29                                                 |     1 |     5 | medium   |
| D2  | Unselected-body move/Alt-drag bindings rely on select-on-press; under a tool that doesn't select on press, dragging unselected B translates the existing selection instead | packages/editing/src/tools/select/selectionContributions.ts:103                                           |     1 |     5 | medium   |
| D3  | Group opacity scrub includes hidden descendants in paint snapshots, letting a hidden child set the readout and get its paint edited                                        | packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts (withDescendants/readSnapshot/snapshotsOf) |     2 |     1 | medium   |
| D4  | Stale eyedropper sample from a superseded press is delivered to the latest onPick callback/target                                                                          | packages/editing/src/tools/eyedropper/useEyedropperTool.ts:88                                             |     3 |     1 | low      |
| D5  | Active opacity scrub keeps old target ids but edits the replacement scene, changing nodes that were never selected                                                         | packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:109                                        |     3 |     1 | medium   |
| D6  | The polygon and star API docs misstate the drag origin.                                                                                                                    | packages/editing/src/tools/polygon/usePolygonTool.tsx:39 (createPolygonTool)                              |     4 |     4 | low      |
| D7  | The custom picker can select the lower of two overlapping nodes depending on the order of its results.                                                                     | packages/editing/src/tools/select/usePickerSelectTool.ts:20 (UseSelectToolOptions.pickEvery)              |     4 |     4 | low      |
| D8  | The eyedropper passes a cross-realm Promise to the consumer as the picked color.                                                                                           | packages/editing/src/tools/eyedropper/useEyedropperTool.ts:90 (useEyedropperTool)                         |     4 |     3 | low      |
| D9  | Bare-adapter point picking misses parts of rotated shapes that extend outside their unrotated boxes.                                                                       | packages/editing/src/tools/select/adapterPointQuery.ts:27 (adapterPointQuery)                             |     4 |     4 | medium   |
| D10 | Shift-wheel rotation is ignored when the wheel event reports horizontal delta.                                                                                             | packages/editing/src/tools/polygon/usePolygonTool.tsx:105 (createPolygonTool)                             |     4 |     1 | medium   |
| D11 | A pending eyedropper sample can invoke the consumer callback after the tool unmounts.                                                                                      | packages/editing/src/tools/eyedropper/useEyedropperTool.ts:89 (useEyedropperTool)                         |     4 |     4 | medium   |
| D12 | Camera motion during a click changes the point sampled by the eyedropper.                                                                                                  | packages/editing/src/tools/eyedropper/useEyedropperTool.ts:88 (useEyedropperTool)                         |     4 |     2 | medium   |
| D13 | A double-click can fail to enter the group it pressed.                                                                                                                     | packages/editing/src/tools/select/groupEntry.ts:29 (createGroupEntryContribution)                         |     4 |     2 | low      |
| D14 | Polygon and star wheel adjustments fail while drawing from the center.                                                                                                     | packages/editing/src/tools/polygon/usePolygonTool.tsx:96 (createPolygonTool)                              |     5 |     3 | medium   |
| D15 | Bare-adapter range selection ignores parallax.                                                                                                                             | packages/editing/src/tools/select/useSelectTool.ts:40 (adapterBetween)                                    |     5 |     2 | medium   |
| D16 | The select tool omits all its bindings from declarative reflection.                                                                                                        | packages/editing/src/tools/select/usePickerSelectTool.ts:268 (createPickerSelectTool)                     |     5 |     1 | low      |
| D17 | Custom select hosts without a body classifier lose empty-canvas gestures.                                                                                                  | packages/editing/src/tools/select/usePickerSelectTool.ts:191 (createPickerSelectTool)                     |     5 |     1 | medium   |
| D18 | The dispatcher bypasses the overridden select picker when it classifies the point as empty.                                                                                | packages/editing/src/tools/select/usePickerSelectTool.ts:170 (SELECT_TOOL_BINDINGS)                       |     6 |     1 | medium   |
| D19 | Shift-dragging a selected object moves the other selected objects.                                                                                                         | packages/editing/src/tools/select/selectPick.ts:59 (createSelectPickAction)                               |     6 |     1 | medium   |
| D20 | The lasso tool documentation points to a removed action path.                                                                                                              | packages/editing/src/tools/lasso/useLassoTool.ts:43 (createLassoTool)                                     |     6 |     1 | low      |
| D21 | Range selection can select a child fully hidden by its group's clip.                                                                                                       | packages/editing/src/tools/select/useSelectTool.ts:40 (adapterBetween)                                    |     7 |     1 | medium   |
| D22 | Reusing one select tool across canvases causes the canvases to share deferred clicks.                                                                                      | packages/editing/src/tools/select/usePickerSelectTool.ts:225 (createPickerSelectTool)                     |     7 |     1 | low      |
| D23 | The pointer follower stays subscribed to the previous store after it loses the pointer dependency.                                                                         | packages/editing/src/tools/shared/pointerFollower.ts:20 (createPointerFollower)                           |     7 |     1 | low      |
| D24 | Each wheel event steps opacity a fixed 5% whatever its delta, so a trackpad swipe drives it to 0 or 100                                                                    | apps/draw/src/opacityScrub/useOpacityScrub.ts:140 (nudge run)                                             |     – |     0 | medium   |
| D25 | Opacity scrub does nothing on a selected group, because only nodes with their own fill or stroke get snapshotted                                                           | apps/draw/src/opacityScrub/useOpacityScrub.ts:66 (readSnapshot / snapshotsOf)                             |     – |     0 | medium   |
| D26 | A stroke with only markers counts as fully opaque, so the scrub starts from the wrong base and the selection can't be brightened                                           | apps/draw/src/opacityScrub/computeScrubbedPaints.ts:15 (brightestAlphaOf)                                 |     – |     0 | low      |
| D27 | A node locked or hidden partway through an opacity scrub stays in the write set and keeps getting edited                                                                   | packages/editing/src/tools/opacityScrub/scrubPaints.ts:38 (applyLive)                                     |     8 |     5 | medium   |
| D28 | After the scene is replaced, the opacity readout stays active until the next input arrives                                                                                 | packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:82 (useOpacityScrubTool)                   |     8 |     5 | medium   |
| D29 | Two separate opacity holds can merge into one session when the tool remounts                                                                                               | packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:64 (startSession)                          |     8 |     5 | medium   |
| D30 | When the last eligible paint is removed, an empty opacity scrub stays active and keeps consuming wheel events                                                              | packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:89 (useOpacityScrubTool)                   |     8 |     4 | medium   |
| D31 | The default selection can override the view's layer order when it chooses among overlapping hits                                                                           | packages/editing/src/tools/select/usePickerSelectTool.ts:221 (pickHit)                                    |     8 |     5 | medium   |
| D32 | Bare-adapter silhouette picks lose their world-unit grab slop on scaled-down shapes                                                                                        | packages/editing/src/tools/select/adapterPointQuery.ts:33 (adapterPointQuery)                             |     8 |     1 | medium   |
| D33 | Opacity scrub skips selected SVG leaf nodes whose fill is inherited rather than set on the node, so they are not scrubbed                                                  | packages/editing/src/tools/opacityScrub/scrubbedPaints.ts:13 (paintsOf)                                   |     9 |     1 | medium   |
| D34 | Arrow keys stop adjusting polygon/star side counts while drawing from the center                                                                                           | packages/editing/src/tools/polygon/usePolygonTool.tsx:120 (createPolygonTool)                             |     9 |     2 | low      |
| D35 | An eyedropper sample that arrives late is passed to an onPick callback the host has since replaced                                                                         | packages/editing/src/tools/eyedropper/useEyedropperTool.ts:97 (useEyedropperTool)                         |    10 |     1 | medium   |
| D36 | When zoomed out, the bare adapter picker misses strokes that are drawn at a fixed screen width but are still visible                                                       | packages/editing/src/tools/select/adapterPointQuery.ts:33 (adapterPointQuery)                             |    10 |     1 | medium   |
| D37 | The bare adapter picker hit-tests groups without applying the group's pose frame                                                                                           | packages/editing/src/tools/select/adapterPointQuery.ts:47 (adapterPointQuery)                             |    10 |     1 | medium   |
| D38 | Turning the opacity wheel past its limit records a paint edit even though the opacity does not change                                                                      | packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:95 (useOpacityScrubTool)                   |    10 |     1 | low      |
| D39 | The bare-adapter picker misses rectangles with a mirrored (negative-scale) pose                                                                                            | packages/editing/src/tools/select/adapterPointQuery.ts:34 (adapterPointQuery)                             |    11 |     1 | medium   |
| D40 | Each wheel event steps the polygon side / star point count whatever its delta, so a short trackpad scroll drives it to the maximum                                         | packages/editing/src/tools/shared/countOption.ts:14 (stepCountOption)                                     |    11 |     1 | medium   |
| D41 | Rebasing an opacity hold after a repaint can add a newly inserted descendant to the hold, so a node that was not in the hold at its start gets scrubbed                    | packages/editing/src/tools/opacityScrub/scrubPaints.ts:84 (rebaseIfRepainted)                             |    12 |     1 | low      |
