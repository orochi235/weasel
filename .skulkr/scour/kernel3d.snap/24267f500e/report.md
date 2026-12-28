# kernel3d.snap: saturation

Repeated blind reviews of the area `kernel3d.snap` (12 files, 826 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D35 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr ledger report kernel3d.snap` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.96 |    $0.39 |     1.6 |
|   3 | claude |        3 |   3 |        6 |   6 |   0 |       16.0 |   10.0 |    83.3% | $0.57 |    $0.29 |     1.5 |
|   4 | claude |        2 |   2 |        7 |   7 |   0 |       22.8 |   15.8 |    90.0% | $0.54 |    $0.33 |     1.5 |
|   5 | claude |        5 |   2 |        9 |   7 |   2 |       18.8 |    9.8 |    55.7% | $0.91 |    $0.36 |     1.8 |
|   6 | claude |        2 |   0 |        9 |   7 |   0 |       26.5 |   17.5 |    50.5% | $0.74 |    $0.44 |     1.0 |
|   7 | claude |        4 |   1 |       10 |   6 |   2 |       17.7 |    7.7 |    31.8% | $0.50 |    $0.44 |     2.1 |
|   8 | claude |        2 |   0 |       10 |   6 |   2 |       17.9 |    7.9 |    28.8% | $0.62 |    $0.51 |     1.8 |
|   9 | codex  |        7 |   7 |       17 |  13 |   2 |       54.6 |   37.6 |    48.1% | $0.40 |    $0.32 |     2.1 |
|  10 | codex  |        6 |   2 |       19 |  11 |   6 |       28.1 |    9.1 |    30.7% | $0.37 |    $0.31 |     1.6 |
|  11 | codex  |        8 |   2 |       21 |  11 |   4 |       34.8 |   13.8 |    25.6% | $0.42 |    $0.30 |     2.2 |
|  12 | codex  |        5 |   0 |       21 |  10 |   4 |       32.5 |   11.5 |    20.7% | $0.40 |    $0.32 |     1.9 |
|  13 | codex  |        6 |   3 |       24 |  12 |   5 |       37.3 |   13.3 |    22.0% | $0.43 |    $0.30 |     2.3 |
|  14 | claude |        7 |   7 |       31 |  19 |   5 |       64.5 |   33.5 |    31.5% | $2.55 |    $0.31 |     3.4 |
|  15 | claude |        5 |   0 |       31 |  14 |  10 |       40.1 |    9.1 |    20.2% | $1.53 |    $0.36 |     2.4 |
|  16 | claude |        5 |   0 |       31 |  13 |   7 |       42.3 |   11.3 |    17.8% | $1.52 |    $0.41 |     2.5 |
|  17 | claude |        7 |   1 |       32 |  13 |   7 |       43.4 |   11.4 |    16.2% | $1.64 |    $0.45 |     2.9 |
|  18 | codex  |        5 |   4 |       36 |  17 |   7 |       55.5 |   19.5 |    20.5% | $0.53 |    $0.41 |     2.8 |
|  19 | codex  |        5 |   2 |       38 |  17 |   9 |       53.2 |   15.2 |    19.3% | $0.52 |    $0.40 |     2.7 |
|  20 | codex  |        6 |   2 |       40 |  17 |  10 |       53.7 |   13.7 |    18.2% | $0.50 |    $0.40 |     2.3 |
|  21 | codex  |        5 |   2 |       42 |  18 |  11 |       56.0 |   14.0 |    18.4% | $0.49 |    $0.39 |     3.0 |
|  22 | codex  |        6 |   2 |       44 |  19 |  11 |       59.7 |   15.7 |    18.6% | $0.52 |    $0.38 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       12 |       15.6 |    3.6 |    20.5% |       – |
| all sources    | Chao2     |        23 |       45 |       22.0 |  458.0 |    91.1% |       – |
| codex × claude | Chapman   |         – |       44 |      503.0 |  459.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                           | where                                                            | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Screen rays are unit-length but point picking caps t at 1, so nodes more than one world unit past the near plane can't be picked | packages/kernel3d/src/screen.ts:89 (rayThroughScreenPoint)       |     – |     0 |      0 | high     |
| D2  | Snap marks beyond the far plane still project to screen overlays because projectPoint checks only the near plane                 | packages/kernel3d/src/snap/marks.ts (projectSnapMarks)           |     1 |     1 |      0 | low      |
| D3  | withAabb treats a pure move far from the origin as a resize, so the scale drifts                                                 | packages/kernel3d/src/pose3.ts:66 (withAabb, `ratio`)            |     2 |     0 |      1 | low      |
| D4  | remappedPose scales by √k when the source rect has zero width or height                                                          | packages/kernel3d/src/screenPose.ts:70-88 (remappedPose)         |     2 |     0 |      2 | low      |
| D5  | withAabb scales a rotated pose's local axes by the ratios of the wrong world axes                                                | packages/kernel3d/src/pose3.ts:77 (withAabb)                     |     3 |     0 |      4 | medium   |
| D6  | A level drag whose cast misses the plane snaps the node back to its press position                                               | packages/kernel3d/src/screenPose.ts:56 (draggedOnLevel)          |     3 |     0 |      1 | medium   |
| D7  | snapBoxes with no query boxes returns every box on a key's first call and none on later ones                                     | packages/kernel3d/src/snap/boxIndex.ts:80 (snapBoxes)            |     3 |     0 |      1 | low      |
| D8  | poseFromBounds inflates every extent under an oblique camera, so a screen rectangle does not round-trip                          | packages/kernel3d/src/screenPose.ts:103 (poseFromBounds)         |     4 |     0 |      5 | medium   |
| D9  | subjectOf reads the subject's boxes without the scene's shown overrides, unlike worldBoxes('shown')                              | packages/kernel3d/src/snap/probes3d.ts:33 (subjectOf)            |     4 |     5 |      2 | medium   |
| D10 | remappedPose scales about the pose's position, so a primitive whose box is off its origin drifts away from the target rect       | packages/kernel3d/src/screenPose.ts:69 (remappedPose)            |     5 |     0 |      2 | medium   |
| D11 | projectSnapMarks drops a whole guide line when one end is behind the camera instead of clipping it at the near plane             | packages/kernel3d/src/snap/marks.ts:45 (projectSnapMarks)        |     5 |     0 |      1 | low      |
| D12 | withAabb cannot resize an axis whose current scale is zero                                                                       | packages/kernel3d/src/pose3.ts:68-72 (withAabb)                  |     7 |     0 |      1 | low      |
| D13 | A right-angle rotation can prevent a collapsed (zero-scale) axis from growing in withAabb                                        | packages/kernel3d/src/pose3.ts:113 (withAabb)                    |     9 |     4 |      0 | medium   |
| D14 | Translating a perspective screen box overshoots the requested rectangle                                                          | packages/kernel3d/src/screenPose.ts:111 (remappedPose)           |     9 |     3 |      0 | medium   |
| D15 | Tall geometry can make level dragging stop before the gesture starts                                                             | packages/kernel3d/src/screenPose.ts:69 (draggedOnLevel)          |     9 |     5 |      0 | medium   |
| D16 | A settled snap index can serve boxes from a replaced scene                                                                       | packages/kernel3d/src/snap/boxIndex.ts:51 (current)              |     9 |     5 |      0 | medium   |
| D17 | Reusing a mutable exclusion array keeps its old snap exclusions                                                                  | packages/kernel3d/src/snap/boxIndex.ts:62 (excludedOf)           |     9 |     2 |      0 | medium   |
| D18 | Resizing an off-origin primitive changes the pose's camera depth                                                                 | packages/kernel3d/src/screenPose.ts:120 (remappedPose)           |     9 |     1 |      0 | medium   |
| D19 | Geometry beyond the far clip plane can win a snap with no visible guide                                                          | packages/kernel3d/src/snap/reach3d.ts:82 (coneAt)                |     9 |     1 |      0 | medium   |
| D20 | Perspective bounds conversion makes a centered box larger than the requested rectangle                                           | packages/kernel3d/src/screenPose.ts:202 (poseFromBounds)         |    10 |     3 |      0 | medium   |
| D21 | The world landing drops the fixed offset of an angle constraint                                                                  | packages/kernel3d/src/snap/landing.ts:61 (landingOf)             |    10 |     1 |      0 | medium   |
| D22 | Uniform screen resize overshoots the requested rectangle even for a centered cube                                                | packages/kernel3d/src/screenPose.ts:124 (remappedPose)           |    11 |     2 |      0 | medium   |
| D23 | A positive fractional pane height changes the horizontal projection scale                                                        | packages/kernel3d/src/project.ts:51 (viewProjectionOf)           |    11 |     2 |      0 | low      |
| D24 | A zero-width rectangle produces a box shorter than the available view-plane height                                               | packages/kernel3d/src/screenPose.ts:163 (extentsCovering)        |    13 |     1 |      0 | low      |
| D25 | Unlimited reach admits snap targets behind the camera                                                                            | packages/kernel3d/src/snap/reach3d.ts:97 (reachedFrom)           |    13 |     1 |      0 | low      |
| D26 | Exact snap coordinates can move a node off its tilted level plane                                                                | packages/kernel3d/src/snap/landing.ts:68 (landingOf)             |    13 |     1 |      0 | low      |
| D27 | A solid whose screen middle sits just below the horizon of its level plane is dragged many times faster than the pointer         | packages/kernel3d/src/screenPose.ts:78 (levelAnchor)             |    14 |     0 |      4 | medium   |
| D28 | A box with an infinite side projects to nothing, or to only its finite end                                                       | packages/kernel3d/src/screen.ts:167 (projectAabbToScreen)        |    14 |     0 |      4 | medium   |
| D29 | A moved group's snap box counts hidden descendants, which the target side leaves out                                             | packages/kernel3d/src/snap/probes3d.ts:35 (subjectOf)            |    14 |     0 |      4 | medium   |
| D30 | withAabb answers a NaN pose for a local box with an infinite side, even for a plain move                                         | packages/kernel3d/src/pose3.ts:121 (withAabb)                    |    14 |     0 |      4 | medium   |
| D31 | One unbounded member takes away a whole selection's side-to-side snap probes and its axis handles                                | packages/kernel3d/src/snap/probes3d.ts:35 (subjectOf, boxProbes) |    14 |     0 |      3 | low      |
| D32 | heldInReach pulls a constrained move off its constraint line when it cuts it at the far plane                                    | packages/kernel3d/src/screenPose.ts:110 (heldInReach)            |    14 |     0 |      2 | low      |
| D33 | A Shift-locked move along one ground axis writes rounding dust into the other                                                    | packages/kernel3d/src/snap/landing.ts:92 (landingOf)             |    14 |     0 |      2 | low      |
| D34 | planeBasis and groundAxes give different ground directions for an oblique up                                                     | packages/kernel3d/src/snap/plane.ts:14 (planeBasis)              |    17 |     0 |      1 | low      |
| D35 | The solver discards a usable iterate when a slope sample crosses the near plane                                                  | packages/kernel3d/src/rootNear.ts:30 (rootNear)                  |    18 |     5 |      0 | medium   |
| D36 | Translating a half-infinite box can move its screen center only half as far as requested                                         | packages/kernel3d/src/screenPose.ts:204 (nearestDepth)           |    18 |     2 |      0 | medium   |
| D37 | A probe just beyond the far plane cannot snap back to a visible target                                                           | packages/kernel3d/src/snap/reach3d.ts:85 (coneAt)                |    18 |     3 |      0 | medium   |
| D38 | A mark hidden by a live override still offers its stored box as a snap target                                                    | packages/kernel3d/src/snap/boxIndex.ts:37 (boxesOf)              |    18 |     2 |      0 | medium   |
| D39 | Level reach accepts a constrained move that passes through the near plane                                                        | packages/kernel3d/src/screenPose.ts:126 (inReach)                |    19 |     2 |      0 | medium   |
| D40 | A horizontal screen line can collapse to a point even when a box can fill it                                                     | packages/kernel3d/src/screenPose.ts:296 (extentsCovering)        |    19 |     1 |      0 | low      |
| D41 | A partially visible box can refuse a screen remap                                                                                | packages/kernel3d/src/screenPose.ts:241 (remappedPose)           |    20 |     1 |      0 | medium   |
| D42 | A visible off-center mesh can have no level drag anchor                                                                          | packages/kernel3d/src/screenPose.ts:78 (levelAnchor)             |    20 |     1 |      0 | medium   |
| D43 | An area-preserving screen resize drops the scale constraint                                                                      | packages/kernel3d/src/screenPose.ts:256 (remappedPose)           |    21 |     1 |      0 | medium   |
| D44 | A visible group cannot start a snap move when its origin is clipped                                                              | packages/kernel3d/src/snap/probes3d.ts:30 (subjectOf)            |    21 |     2 |      0 | medium   |
| D45 | Translating a box that straddles the near plane overshoots the requested screen move                                             | packages/kernel3d/src/screenPose.ts:185 (poseDrawing)            |    22 |     1 |      0 | medium   |
| D46 | An unbounded side can disable reverse projection at any depth                                                                    | packages/kernel3d/src/screenPose.ts:205 (nearestDepth)           |    22 |     1 |      0 | medium   |
