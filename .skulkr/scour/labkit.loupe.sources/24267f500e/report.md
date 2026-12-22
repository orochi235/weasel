# labkit.loupe.sources: saturation

Repeated blind reviews of the area `labkit.loupe.sources` (11 files, 908 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D24 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report labkit.loupe.sources` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       18 |  16 |       18 |  16 |   2 |       50.0 |   32.0 |    64.0% | $0.38 |    $0.02 |     2.7 |
|   3 | codex  |       15 |   3 |       21 |   9 |  10 |       23.7 |    2.7 |    12.2% | $0.28 |    $0.03 |     2.2 |
|   4 | codex  |       13 |   0 |       21 |   5 |   7 |       22.3 |    1.3 |     5.4% | $0.26 |    $0.04 |     1.8 |
|   5 | codex  |       16 |   1 |       22 |   4 |   5 |       23.3 |    1.3 |     3.8% | $0.28 |    $0.06 |     2.2 |
|   6 | codex  |        6 |   6 |       28 |  10 |   5 |       36.3 |    8.3 |    11.9% | $0.38 |    $0.06 |     1.4 |
|   7 | codex  |        8 |   4 |       32 |  11 |   8 |       38.5 |    6.5 |    11.5% | $0.41 |    $0.06 |     1.6 |
|   8 | codex  |        4 |   0 |       32 |   9 |   8 |       36.4 |    4.4 |     8.9% | $0.36 |    $0.07 |     1.5 |
|   9 | codex  |        5 |   2 |       34 |  10 |   9 |       38.9 |    4.9 |     9.5% | $0.32 |    $0.08 |     1.3 |
|  10 | codex  |        9 |   3 |       37 |  12 |   7 |       46.3 |    9.3 |    11.2% | $0.38 |    $0.08 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       27.8 |   12.8 |    22.9% |       – |
| all sources | Chao2     |        11 |       37 |       10.0 |    9.4 |    11.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                         | where                                                                             | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A connected canvas from another document can be sampled using the wrong bounds.                | packages/labkit/src/loupe/sourceLens.ts:47                                        |     1 |     5 | low      |
| D2  | A mounted scene lens can stop following camera changes until it reattaches.                    | packages/labkit/src/loupe/sources/sceneSource.tsx:100                             |     1 |     5 | medium   |
| D3  | Removing a pixel source leaves its last picture on screen                                      | packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource)          |     2 |     4 | medium   |
| D4  | A resize during bitmap creation changes the capture metadata                                   | packages/labkit/src/loupe/sources/pixelSource.ts:150 (createPixelSource capture)  |     2 |     4 | medium   |
| D5  | Split renders give two sibling portals the same React key                                      | packages/labkit/src/loupe/sources/renderSource.tsx:67 (RenderSourcePortals)       |     2 |     4 | medium   |
| D6  | Pixel subscriptions stay on the canvas that existed at subscription time                       | packages/labkit/src/loupe/sources/pixelSource.ts:89 (createPixelSource subscribe) |     2 |     4 | medium   |
| D7  | An eyedropper with no attached pixel lens cannot sample a captured WebGL source                | packages/labkit/src/loupe/sources/pixelSource.ts:92 (createPixelSource sample)    |     2 |     4 | medium   |
| D8  | The grid assumes square pixels for a canvas stretched unevenly                                 | packages/labkit/src/loupe/sources/pixelSource.ts:156 (createPixelSource capture)  |     2 |     3 | medium   |
| D9  | A stack disappearing leaves its last picture on screen                                         | packages/labkit/src/loupe/sources/stackSource.ts:94 (createStackSource attach)    |     2 |     4 | medium   |
| D10 | Adding a timed layer leaves existing subscribers disconnected from the clock                   | packages/labkit/src/loupe/sources/stackSource.ts:73 (createStackSource subscribe) |     2 |     3 | medium   |
| D11 | The Live stack merges layer-local drawing operations into one canvas                           | packages/labkit/src/loupe/sources/stackSource.ts:95 (createStackSource attach)    |     2 |     1 | medium   |
| D12 | Detached render handles can put their slots back into the portal map                           | packages/labkit/src/loupe/sources/renderSource.tsx:45 (createRenderSource attach) |     2 |     3 | low      |
| D13 | A scene camera thunk can pan in place without updating the lens                                | packages/labkit/src/loupe/sources/sceneSource.tsx:90 (createSceneSource follow)   |     2 |     4 | medium   |
| D14 | An absent scene is advertised as an available Live source                                      | packages/labkit/src/loupe/sources/sceneSource.tsx:66 (createSceneSource)          |     2 |     3 | medium   |
| D15 | One paint exception can stop unrelated cells from painting                                     | packages/labkit/src/loupe/sources/frameCell.ts:26 (attachFrameCell run)           |     2 |     2 | medium   |
| D16 | A custom source's video frame is cropped using its element dimensions                          | packages/labkit/src/loupe/sourceLens.ts:92 (drawSourceLens)                       |     2 |     2 | low      |
| D17 | Capturing a single offscreen canvas unnecessarily requires a document                          | packages/labkit/src/loupe/sources/pixelSource.ts:149 (createPixelSource capture)  |     2 |     1 | low      |
| D18 | A normal stack repaint can leave the grid's edge mask stale                                    | packages/labkit/src/loupe/sources/stackSource.ts:73 (createStackSource subscribe) |     2 |     2 | medium   |
| D19 | A connected canvas with no content area is sampled as if it filled the host                    | packages/labkit/src/loupe/sourceLens.ts:53 (sourceBoxIn)                          |     3 |     1 | medium   |
| D20 | The scene lens drops the requested DPR                                                         | packages/labkit/src/loupe/sources/sceneSource.tsx:73 (createSceneSource)          |     3 |     2 | medium   |
| D21 | Stack magnification and capture can select a different pixel from the eyedropper               | packages/labkit/src/loupe/sources/stackSource.ts:40 (captureStack)                |     3 |     2 | low      |
| D22 | A synchronous first redraw can leak a pixel source retain.                                     | packages/labkit/src/loupe/sources/pixelSource.ts:73 (createPixelSource)           |     5 |     1 | low      |
| D23 | The frame scheduler drops unrelated callbacks once one throws                                  | packages/labkit/src/loupe/lens/useFrameSchedule.ts:10 (useFrameSchedule)          |     – |     0 | low      |
| D24 | A failed initial redraw can strand a canvas hold and an attached reader                        | packages/labkit/src/loupe/sources/canvasHold.ts:34 (hold)                         |     6 |     5 | medium   |
| D25 | The Pixels label can describe a resized canvas while capture still reads the old backing store | packages/labkit/src/loupe/sources/pixelSource.ts:103 (createPixelSource)          |     6 |     3 | low      |
| D26 | A new subscription can hide a canvas replacement from existing subscribers                     | packages/labkit/src/loupe/sources/relay.ts:33 (createRelay.subscribe)             |     6 |     5 | medium   |
| D27 | A static hand-assembled stack can mount without notifying source subscribers                   | packages/labkit/src/loupe/sources/stackSource.ts:71 (createStackSource)           |     6 |     1 | medium   |
| D28 | A source can declare pixel output without implementing the required capture                    | packages/labkit/src/loupe/sources/lensSource.ts:57 (LensSource)                   |     6 |     3 | low      |
| D29 | A scene lens can keep the last dynamic camera after its getter switches to a static camera     | packages/labkit/src/loupe/sources/sceneSource.tsx:101 (createSceneSource.follow)  |     6 |     1 | low      |
| D30 | A mounted but hidden canvas still wins source selection                                        | packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource.status)   |     7 |     3 | medium   |
| D31 | A followed scene can disappear while its lens still shows the old scene                        | packages/labkit/src/loupe/sources/sceneSource.tsx:108 (follow)                    |     7 |     2 | medium   |
| D32 | Hiding a static stack layer can leave a subscribed color readout stale                         | packages/labkit/src/loupe/sources/stackSource.ts:69 (createStackSource)           |     7 |     1 | medium   |
| D33 | A failed vector layer can leave the lens canvas clipped even after rendering recovers          | packages/labkit/src/loupe/sources/stackSource.ts:105 (createStackSource.attach)   |     7 |     2 | medium   |
| D34 | A scene source reports availability while its host is missing                                  | packages/labkit/src/loupe/sources/sceneSource.tsx:91 (createSceneSource)          |     9 |     1 | low      |
| D35 | Replacing a canvas attachment leaves the previous canvas painting into the slot                | packages/labkit/src/loupe/sources/frameCell.ts:22 (attachFrameCell)               |     9 |     1 | low      |
| D36 | Each update can start another permanent paint loop for the same cell                           | packages/labkit/src/loupe/sources/frameCell.ts:47 (attachFrameCell)               |    10 |     1 | medium   |
| D37 | A retained frame scheduler keeps accepting callbacks after unmount                             | packages/labkit/src/loupe/sources/useFrameSchedule.ts:7 (useFrameSchedule)        |    10 |     1 | medium   |
| D38 | A mounted stack surface is considered available before it has a drawable element               | packages/labkit/src/loupe/sources/stackSource.ts:83 (createStackSource)           |    10 |     1 | low      |
