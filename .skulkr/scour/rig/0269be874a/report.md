# rig: saturation

Repeated blind reviews of the area `rig` (16 files, 954 lines) at the frozen commit
`0269be874a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.96, or 40 occasions have run.
Stopped: ready to fix: 11.5 known defects per thousand lines, at least 5. The next defect should cost about $0.81. `skulkr scour report rig` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.18 |    $0.06 |     0.2 |
|   2 | claude |        4 |   3 |        6 |   5 |   1 |       12.3 |    6.3 |    51.0% | $1.07 |    $0.21 |     1.6 |
|   3 | claude |        4 |   3 |        9 |   7 |   2 |       17.2 |    8.2 |    49.5% | $1.06 |    $0.26 |     2.3 |
|   4 | claude |        3 |   0 |        9 |   4 |   4 |       10.5 |    1.5 |    16.0% | $0.58 |    $0.32 |     1.2 |
|   5 | claude |        3 |   2 |       11 |   6 |   4 |       14.6 |    3.6 |    25.0% | $0.53 |    $0.31 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        9 |       12.1 |    3.1 |    23.8% |       – |
| all sources    | Chao2     |         5 |       11 |       14.6 |    3.6 |    25.0% |       – |
| codex × claude | Chapman   |         – |       11 |       19.0 |    8.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                       | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Active joint is stored by name only, so switching rigs silently selects another rig's joint with the same name                                        | packages/rig/src/bone/rigEditState.ts:27                                                                    |     1 |     1 |      1 | medium   |
| D2  | Weight stroke re-resolves the rig per dab with the joint name captured at press, so a mid-gesture rig change commits edits to two rigs                | packages/rig/src/weight/weightActions.ts:143                                                                |     1 |     1 |      0 | medium   |
| D3  | sceneReach uses the larger world extent as a circular radius, so under nonuniform zoom, joint picking and the brush overreach what is drawn on screen | packages/rig/src/bone/placedRig.ts:28 (sceneReach)                                                          |     1 |     1 |      0 | medium   |
| D4  | Weight overlay colors every dot as zero weight when the active joint is missing from the skeleton, instead of drawing them gray                       | packages/rig/src/weight/weightOverlay.ts:45 (createWeightOverlay draw)                                      |     2 |     0 |      2 | low      |
| D5  | weight.paint start ignores ctx.params while moves merge them, so a begin() with radiusPx sizes the first dab wrong                                    | packages/rig/src/weight/weightActions.ts:141 (weight.paint start)                                           |     2 |     0 |      1 | low      |
| D6  | Tool overlay subscriptions read the subscribe option once, so one added or changed after mount is never listened to                                   | packages/rig/src/bone/useBoneTool.ts:63 (env.listen); packages/rig/src/weight/useWeightTool.ts:58 (listen)  |     2 |     0 |      4 | low      |
| D7  | Weight tool reads skinned paths through their own pose only, so a transformed rig node puts the dots and brush in the wrong place                     | packages/rig/src/weight/weightActions.ts:51 (weighedPaths)                                                  |     3 |     0 |      2 | medium   |
| D8  | Bone tool places the skeleton through the rig node's pose alone, ignoring its ancestors' frames                                                       | packages/rig/src/bone/placedRig.ts:24 (placedRig); packages/rig/src/bone/boneActions.ts:49 (commitSkeleton) |     3 |     0 |      2 | medium   |
| D9  | Rig tools always place skeletons with the auto pose descriptor, ignoring the canvas's own                                                             | packages/rig/src/bone/placedRig.ts:24 (placedRig); packages/rig/src/bone/boneActions.ts:49 (commitSkeleton) |     3 |     0 |      1 | low      |
| D10 | A bone drag released where it started still commits a "Move joint" undo entry                                                                         | packages/rig/src/bone/boneActions.ts:101 (shapeAction onEnd)                                                |     5 |     0 |      1 | low      |
| D11 | Removing joints strips skins and joint bindings inside nested rig nodes too                                                                           | packages/rig/src/bone/boneActions.ts:52 (commitSkeleton strip)                                              |     5 |     0 |      1 | low      |
