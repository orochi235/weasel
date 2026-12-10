# kernel3d.snap: saturation

Repeated blind reviews of the area `kernel3d.snap` (9 files, 826 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.41. `skulkr scour report kernel3d.snap` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.96 |    $0.39 |     1.6 |
|   3 | claude |        3 |   3 |        6 |   6 |   0 |       16.0 |   10.0 |    83.3% | $0.57 |    $0.29 |     1.5 |
|   4 | claude |        2 |   2 |        8 |   8 |   0 |       29.0 |   21.0 |    91.3% | $0.54 |    $0.29 |     1.5 |
|   5 | claude |        5 |   2 |       10 |   7 |   3 |       16.5 |    6.5 |    44.3% | $0.91 |    $0.32 |     1.8 |
|   6 | claude |        2 |   0 |       10 |   7 |   1 |       18.8 |    8.8 |    44.1% | $0.74 |    $0.39 |     1.0 |
|   7 | claude |        4 |   1 |       11 |   6 |   3 |       16.1 |    5.1 |    27.1% | $0.50 |    $0.40 |     2.1 |
|   8 | claude |        2 |   0 |       11 |   6 |   3 |       16.3 |    5.3 |    25.0% | $0.62 |    $0.46 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| claude         | Chao2     |         7 |       10 |       13.6 |    3.6 |    20.8% |       – |
| all sources    | Chao2     |         9 |       12 |        8.0 |    9.0 |    42.9% |       – |
| codex × claude | Chapman   |         – |       11 |       21.0 |   10.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                           | where                                                      | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Screen rays are unit-length but point picking caps t at 1, so nodes more than one world unit past the near plane can't be picked | packages/kernel3d/src/screen.ts:89 (rayThroughScreenPoint) |     – |     0 |      0 | high     |
| D2  | Snap marks beyond the far plane still project to screen overlays because projectPoint checks only the near plane                 | packages/kernel3d/src/snap/marks.ts (projectSnapMarks)     |     1 |     1 |      0 | low      |
| D3  | withAabb treats a pure move far from the origin as a resize, so the scale drifts                                                 | packages/kernel3d/src/pose3.ts:66 (withAabb, `ratio`)      |     2 |     0 |      1 | low      |
| D4  | remappedPose scales by √k when the source rect has zero width or height                                                          | packages/kernel3d/src/screenPose.ts:70-88 (remappedPose)   |     2 |     0 |      2 | low      |
| D5  | withAabb scales a rotated pose's local axes by the ratios of the wrong world axes                                                | packages/kernel3d/src/pose3.ts:77 (withAabb)               |     3 |     0 |      4 | medium   |
| D6  | A level drag whose cast misses the plane snaps the node back to its press position                                               | packages/kernel3d/src/screenPose.ts:56 (draggedOnLevel)    |     3 |     0 |      1 | medium   |
| D7  | snapBoxes with no query boxes returns every box on a key's first call and none on later ones                                     | packages/kernel3d/src/snap/boxIndex.ts:80 (snapBoxes)      |     3 |     0 |      1 | low      |
| D8  | poseFromBounds inflates every extent under an oblique camera, so a screen rectangle does not round-trip                          | packages/kernel3d/src/screenPose.ts:103 (poseFromBounds)   |     4 |     0 |      5 | medium   |
| D9  | subjectOf reads the subject's boxes without the scene's shown overrides, unlike worldBoxes('shown')                              | packages/kernel3d/src/snap/probes3d.ts:33 (subjectOf)      |     4 |     0 |      2 | low      |
| D10 | remappedPose scales about the pose's position, so a primitive whose box is off its origin drifts away from the target rect       | packages/kernel3d/src/screenPose.ts:69 (remappedPose)      |     5 |     0 |      2 | medium   |
| D11 | projectSnapMarks drops a whole guide line when one end is behind the camera instead of clipping it at the near plane             | packages/kernel3d/src/snap/marks.ts:45 (projectSnapMarks)  |     5 |     0 |      1 | low      |
| D12 | withAabb cannot resize an axis whose current scale is zero                                                                       | packages/kernel3d/src/pose3.ts:68-72 (withAabb)            |     7 |     0 |      1 | low      |
