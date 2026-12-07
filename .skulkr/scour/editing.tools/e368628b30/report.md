# editing.tools: saturation

Repeated blind reviews of the area `editing.tools` (34 files, 1857 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report editing.tools` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       23 |       43.6 |   20.6 |    22.2% |       – |
| all sources | Chao2     |         7 |       23 |        7.0 |   20.6 |    22.2% |       – |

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
