# apps.site.demos.part2_2: saturation

Repeated blind reviews of the area `apps.site.demos.part2_2` (19 files, 2112 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.9%). The next defect should cost about $1.67. `skulkr scour report apps.site.demos.part2_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.38 |    $0.69 |     2.6 |
|   2 | claude |        3 |   3 |        5 |   5 |   0 |       10.0 |    5.0 |   100.0% | $1.11 |    $0.50 |     2.5 |
|   3 | claude |        4 |   2 |        7 |   4 |   3 |        8.8 |    1.8 |    22.9% | $1.07 |    $0.51 |     2.7 |
|   4 | claude |        3 |   2 |        9 |   5 |   4 |       11.3 |    2.3 |    25.1% | $0.66 |    $0.47 |     1.7 |
|   5 | claude |        3 |   1 |       10 |   6 |   2 |       17.2 |    7.2 |    32.1% | $0.93 |    $0.52 |     2.4 |
|   6 | claude |        4 |   1 |       11 |   4 |   5 |       12.3 |    1.3 |    13.3% | $0.71 |    $0.53 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude      | Chao2     |         6 |       11 |       12.3 |    1.3 |    13.3% |       – |
| all sources | Chao2     |         7 |       12 |       14.1 |    2.1 |    17.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                          | first | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A second touch overwrites the single stored press, and moves/releases don't check pointer id, so either touch can end or activate the other's gesture | apps/site/demos/GestureGrammarDemo.tsx:188                                                                     |     – |      0 | low      |
| D2  | The drag event is built from the modifiers held when the drag threshold is crossed, not those held at press                                           | apps/site/demos/GestureGrammarDemo.tsx:179 (onPointerMove)                                                     |     1 |      3 | low      |
| D3  | Pointer coordinates land 1px off the drawing, and the canvas overflows its 520px surface                                                              | apps/site/demos/GesturesDemo.tsx:283 (onPointerDown / onPointerMove, via dragPointOf and clientToCanvas)       |     1 |      2 | low      |
| D4  | A canceled rect, radial or threshold drag stays drawn and its readout stays live                                                                      | apps/site/demos/GesturesDemo.tsx:238 (useDragRect / useDragRadial options), :302 (startThresholdDrag options)  |     2 |      2 | low      |
| D5  | Drag readout prints raw fractional client coordinates                                                                                                 | apps/site/demos/GesturesDemo.tsx:228 (useDragGesture onMove)                                                   |     2 |      2 | low      |
| D6  | A chip can be minted with hue 360, past the slider's max of 359                                                                                       | apps/site/demos/HistoryDemo.tsx:62 (create → mint)                                                             |     2 |      3 | low      |
| D7  | GeomDemo's curve and table leave out a dot cloned by Alt-drag, so the curve no longer follows the dragged dot                                         | apps/site/demos/GeomDemo.tsx:121 (centersOf)                                                                   |     3 |      1 | low      |
| D8  | When the click-gesture drag is canceled, its overlay and readout still show the gesture as live                                                       | apps/site/demos/GesturesDemo.tsx:224 (click useDragGesture)                                                    |     3 |      1 | low      |
| D9  | The local-space rect's position and size are defined twice, once in TS constants and again in the site stylesheet                                     | apps/site/demos/GesturesDemo.tsx:27 (HX, HY, HW, HH)                                                           |     4 |      2 | low      |
| D10 | Switching mode mid-gesture leaves the previous mode's controller or threshold drag running                                                            | apps/site/demos/GesturesDemo.tsx:340 (selectMode)                                                              |     4 |      2 | low      |
| D11 | A second pointer restarts the gesture already in flight, and moves from both pointers feed it                                                         | apps/site/demos/GesturesDemo.tsx:283 (onPointerDown / onPointerMove)                                           |     5 |      1 | low      |
| D12 | A grid line or solid face is dropped entirely when any one of its vertices is behind the camera, instead of being clipped                             | apps/site/demos/Kernel3dDemo.tsx:62 (groundGrid), apps/site/demos/Kernel3dDemo.tsx:101 (solidsLayer face loop) |     6 |      1 | low      |
