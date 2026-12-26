# apps.guide-stoat.src.steps.part4_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part4_1` (20 files, 1301 lines) at the frozen commit
`2fdcc29f02`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr scour report apps.guide-stoat.src.steps.part4_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.57 |    $0.09 |     3.2 |
|   2 | codex  |        5 |   3 |        9 |   6 |   3 |       12.0 |    3.0 |    25.0% | $0.60 |    $0.13 |     3.2 |
|   3 | codex  |        7 |   3 |       12 |   6 |   5 |       14.4 |    2.4 |    17.2% | $0.55 |    $0.14 |     3.1 |
|   4 | codex  |        6 |   1 |       13 |   6 |   3 |       17.5 |    4.5 |    18.0% | $0.47 |    $0.17 |     2.5 |
|   5 | codex  |        3 |   1 |       14 |   7 |   3 |       20.5 |    6.5 |    20.6% | $0.53 |    $0.19 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       20.5 |    6.5 |    20.6% |       – |
| all sources | Chao2     |         5 |       14 |        5.0 |    6.5 |    20.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                    | where                                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The room paints boxes through its floor                                                   | apps/guide-stoat/src/steps/45-3d/renderer.ts:94 (createRoomLayer)                  |     – |     0 | medium   |
| D2  | Stopping an overshooting spring can put the zoom outside the slider's range               | apps/guide-stoat/src/steps/41-motion/readout.ts:44 (useReadout)                    |     – |     0 | low      |
| D3  | The Boxes list reports multiple selections as a single-select listbox                     | apps/guide-stoat/src/steps/42-scene-motion/BoxList.tsx:29 (BoxList)                |     – |     0 | low      |
| D4  | The walker opens outside a narrow canvas                                                  | apps/guide-stoat/src/steps/43-rig/Walk.tsx:43 (WalkApp)                            |     – |     0 | medium   |
| D5  | Canceling a seam drag can erase the remembered pane width                                 | apps/guide-stoat/src/steps/41-motion/Motion.tsx:96 (MotionApp)                     |     1 |     1 | low      |
| D6  | The split seam moves in the wrong direction in a right-to-left host                       | apps/guide-stoat/src/steps/41-motion/Motion.tsx:96 (MotionApp)                     |     1 |     2 | low      |
| D7  | Clearing a box label leaves a nameless option in the box list                             | apps/guide-stoat/src/steps/42-scene-motion/BoxList.tsx:12 (boxesOf)                |     1 |     1 | low      |
| D8  | The rotated green box can be selected by clicking empty space next to it                  | apps/guide-stoat/src/steps/45-3d/Room.tsx:75 (RoomApp)                             |     1 |     2 | medium   |
| D9  | The room can select a box through the opaque floor                                        | apps/guide-stoat/src/steps/45-3d/Room.tsx:75 (RoomApp)                             |     1 |     5 | medium   |
| D10 | Moving a box around the camera can make it vanish when the eye enters it                  | apps/guide-stoat/src/steps/45-3d/renderer.ts:55 (facesToward)                      |     1 |     3 | medium   |
| D11 | Center-distance sorting draws the wrong box on top even when the boxes are disjoint       | apps/guide-stoat/src/steps/45-3d/renderer.ts:136 (createRoomLayer)                 |     2 |     4 | medium   |
| D12 | A face lying in the cut plane is returned on both sides of the cut                        | apps/guide-stoat/src/steps/45-3d/cut.ts:35 (cutPolygon)                            |     2 |     3 | low      |
| D13 | The Scene Motion step's resize seam moves opposite to the pointer in a right-to-left host | apps/guide-stoat/src/steps/41-motion/Motion.tsx:96 (MotionApp)                     |     2 |     1 | low      |
| D14 | The scene-motion list can grow the canvas row beyond the example                          | apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.css:38 (.scene-motion-list) |     3 |     1 | low      |
| D15 | The scene-motion opening view cuts off the first page at narrow widths                    | apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.tsx:31 (START_VIEW)         |     3 |     2 | medium   |
| D16 | The walk cycle draws the back toe through the ground                                      | apps/guide-stoat/src/steps/43-rig/walker.ts:64 (LEG_PATH)                          |     3 |     1 | low      |
| D17 | Picking a rotated box fits the camera to its unrotated rectangle                          | apps/guide-stoat/src/steps/42-scene-motion/camera.ts:11 (easeCameraTo)             |     4 |     1 | medium   |
| D18 | Two zoom readouts sharing an animator interrupt each other's springs                      | apps/guide-stoat/src/steps/41-motion/readout.ts:50 (useReadout)                    |     5 |     1 | low      |
