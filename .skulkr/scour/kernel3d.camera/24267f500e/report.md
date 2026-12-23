# kernel3d.camera: saturation

Repeated blind reviews of the area `kernel3d.camera` (9 files, 859 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.21. `skulkr scour report kernel3d.camera` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        9 |   8 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.25 |    $0.03 |     1.7 |
|   3 | codex  |       11 |   5 |       14 |   8 |   5 |       18.3 |    4.3 |    23.4% | $0.34 |    $0.04 |     2.3 |
|   4 | codex  |       12 |   3 |       17 |   7 |   5 |       20.7 |    3.7 |    14.4% | $0.28 |    $0.05 |     2.3 |
|   5 | codex  |       10 |   2 |       19 |   8 |   4 |       25.4 |    6.4 |    14.9% | $0.24 |    $0.06 |     1.8 |
|   6 | codex  |        9 |   1 |       20 |   9 |   2 |       36.9 |   16.9 |    15.9% | $0.48 |    $0.08 |     2.0 |
|   7 | codex  |       10 |   0 |       20 |   7 |   3 |       27.0 |    7.0 |     9.9% | $0.53 |    $0.11 |     1.8 |
|   8 | codex  |       11 |   0 |       20 |   6 |   2 |       27.9 |    7.9 |     7.5% | $0.51 |    $0.13 |     2.5 |
|   9 | codex  |        4 |   4 |       24 |  10 |   2 |       46.2 |   22.2 |    12.4% | $0.43 |    $0.13 |     2.0 |
|  10 | codex  |        5 |   4 |       28 |  13 |   3 |       53.4 |   25.4 |    15.1% | $0.38 |    $0.12 |     1.6 |
|  11 | codex  |        4 |   2 |       30 |  14 |   3 |       59.7 |   29.7 |    15.6% | $0.39 |    $0.13 |     1.5 |
|  12 | codex  |        4 |   2 |       32 |  15 |   4 |       57.8 |   25.8 |    15.9% | $0.34 |    $0.13 |     1.4 |
|  13 | codex  |        4 |   1 |       33 |  15 |   4 |       59.0 |   26.0 |    15.3% | $0.37 |    $0.14 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       29.2 |   16.2 |    38.6% |       – |
| all sources | Chao2     |        14 |       33 |       13.0 |   26.1 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                                                                                                                         | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Aim construction overwrites the viewport’s existing up direction with the default when no explicit up option is supplied. | packages/kernel3d/src/aim.ts (aimOf3d and aimSpace3d)                                                                                                         |     1 |     8 | medium   |
| D2  | A collapsed source pane draws a degenerate 3D aim outline.                                                                | packages/kernel3d/src/aim.ts:47 (frustumOf)                                                                                                                   |     2 |     5 | low      |
| D3  | An axis handle can be drawn even when its drag cannot cast onto an axis plane.                                            | packages/kernel3d/src/axisMove/handles.ts:82 (axisHandles)                                                                                                    |     2 |     7 | medium   |
| D4  | A multi-selection axis drag measures motion at the wrong depth.                                                           | packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)                                                                                                  |     2 |     7 | medium   |
| D5  | Hit tolerance misses points just outside a wide arrowhead.                                                                | packages/kernel3d/src/axisMove/handles.ts:116 (axisHandleAt)                                                                                                  |     2 |     7 | medium   |
| D6  | A toward-camera handle can be longer than its side-on length.                                                             | packages/kernel3d/src/axisMove/handles.ts:82 (axisHandles)                                                                                                    |     2 |     1 | low      |
| D7  | Transform Again loses the vertical displacement of an axis move.                                                          | packages/kernel3d/src/axisMove/action.ts:96 (createAxisMove)                                                                                                  |     2 |     2 | medium   |
| D8  | A camera dep's documented origin shifts the wheel and WebKit pinch anchors twice.                                         | packages/kernel3d/src/cameraDep.ts:23 (Camera3dDep.origin)                                                                                                    |     2 |     6 | medium   |
| D9  | An infinite pitch delta moves the camera despite the non-finite turn guard.                                               | packages/kernel3d/src/camera.ts:220 (orbitBy)                                                                                                                 |     2 |     6 | low      |
| D10 | Axis handles appear for selections beyond the camera's far clip plane.                                                    | packages/kernel3d/src/axisMove/handles.ts:75 (axisHandles)                                                                                                    |     3 |     1 | medium   |
| D11 | Orbit and dolly clamp camera fields their gestures do not control.                                                        | packages/kernel3d/src/camera.ts:220 (orbitBy), packages/kernel3d/src/camera.ts:229 (dollyBy)                                                                  |     3 |     4 | medium   |
| D12 | In a tilted world, the aim projects and unprojects on different planes.                                                   | packages/kernel3d/src/aim.ts:134 (aimSpace3d), packages/kernel3d/src/aim.ts:141 (aimSpace3d.project), packages/kernel3d/src/aim.ts:145 (aimSpace3d.unproject) |     3 |     4 | medium   |
| D13 | GPU camera orientation loses precision when orbiting close to a far-away target.                                          | packages/kernel3d/src/camera.ts:163 (cameraFrame), packages/kernel3d/src/camera.ts:117 (cameraBasis), packages/kernel3d/src/camera.ts:136 (cameraView)        |     3 |     3 | low      |
| D14 | Axis moves accept snap landings the 3D pose descriptor cannot use.                                                        | packages/kernel3d/src/axisMove/action.ts:148 (alongAxis)                                                                                                      |     3 |     3 | medium   |
| D15 | Modifier-wheel mode still captures trackpad pinch when trackpad pinch is disabled.                                        | packages/kernel3d/src/cameraRig.ts:47 (createCameraRigActions)                                                                                                |     4 |     3 | medium   |
| D16 | Dragging a pane's axis handle can use the root camera instead of the pane's camera.                                       | packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)                                                                                                  |     4 |     1 | medium   |
| D17 | A nearly downward up vector can reverse the camera's yaw-zero direction.                                                  | packages/kernel3d/src/camera.ts:76 (orbitFrame)                                                                                                               |     4 |     1 | low      |
| D18 | Ctrl+mouse-wheel still dollies when the camera rig's wheel input is disabled.                                             | packages/kernel3d/src/cameraRig.ts:48 (createCameraRigActions)                                                                                                |     5 |     1 | medium   |
| D19 | Creating an exact top-down orbit camera yields a singular view.                                                           | packages/kernel3d/src/camera.ts:56 (createCamera)                                                                                                             |     5 |     1 | medium   |
| D20 | Adding a host snap dep makes an axis drag use a different, wrong camera.                                                  | packages/kernel3d/src/axisMove/action.ts:140 (alongAxis)                                                                                                      |     6 |     2 | medium   |
| D21 | Screen-space axis arrows are hit-tested in world coordinates                                                              | packages/kernel3d/src/axisMove/layer.ts:34 (axisHandlesLayer)                                                                                                 |     9 |     5 | medium   |
| D22 | A visible axis handle disappears just inside the near plane                                                               | packages/kernel3d/src/axisMove/handles.ts:90 (axisHandles)                                                                                                    |     9 |     3 | low      |
| D23 | A rejected host snap still publishes snap guides during an axis drag                                                      | packages/kernel3d/src/axisMove/action.ts:157 (alongAxis)                                                                                                      |     9 |     1 | medium   |
| D24 | Panning between 3D aim spaces with different up axes translates along the wrong world axis                                | packages/kernel3d/src/aim.ts:125 (aimOf3d.pannedIn)                                                                                                           |     9 |     1 | medium   |
| D25 | Overlapping axis shafts make a press on one axis's shaft drag the other axis                                              | packages/kernel3d/src/axisMove/handles.ts:126 (axisHandleAt)                                                                                                  |    10 |     1 | medium   |
| D26 | A gizmo configured to a compact size loses even its side-on handles                                                       | packages/kernel3d/src/axisMove/handles.ts:94 (axisHandles)                                                                                                    |    10 |     1 | low      |
| D27 | Axis handles can move an object other than the one they surround                                                          | packages/kernel3d/src/axisMove/action.ts:104 (createAxisMove)                                                                                                 |    10 |     2 | medium   |
| D28 | A directionless world up vector disables aim ground interaction                                                           | packages/kernel3d/src/aim.ts:105 (aimOf3d), packages/kernel3d/src/aim.ts:136 (aimSpace3d)                                                                     |    10 |     2 | medium   |
| D29 | In short panes an axis handle's tip can be drawn beyond the axis's vanishing point                                        | packages/kernel3d/src/axisMove/handles.ts:87 (axisHandles)                                                                                                    |    11 |     1 | low      |
| D30 | A 3D aim target projects and picks points beyond its camera's far clip plane                                              | packages/kernel3d/src/aim.ts:144 (aimSpace3d)                                                                                                                 |    11 |     1 | medium   |
| D31 | Absolute and eye-relative camera matrices can face in different directions                                                | packages/kernel3d/src/camera.ts:144 (viewOf)                                                                                                                  |    12 |     1 | low      |
| D32 | Dolly bindings accept both gesture payloads and silently discard the wheel delta                                          | packages/kernel3d/src/actionParamSchema.ts:8 (DollyParams)                                                                                                    |    12 |     1 | low      |
| D33 | Axis movement bypasses the selection transform capability                                                                 | packages/kernel3d/src/axisMove/action.ts:95 (createAxisMove)                                                                                                  |    13 |     1 | medium   |
