# labkit.loupe.sources: saturation

Repeated blind reviews of the area `labkit.loupe.sources` (9 files, 908 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr scour report labkit.loupe.sources` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       22 |       23.3 |    1.3 |     4.2% |       – |
| all sources | Chao2     |         6 |       22 |        5.0 |    1.3 |     4.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                           | where                                                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A connected canvas from another document can be sampled using the wrong bounds.  | packages/labkit/src/loupe/sourceLens.ts:47                                        |     1 |     5 | low      |
| D2  | A mounted scene lens can stop following camera changes until it reattaches.      | packages/labkit/src/loupe/sources/sceneSource.tsx:100                             |     1 |     5 | medium   |
| D3  | Removing a pixel source leaves its last picture on screen                        | packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource)          |     2 |     4 | medium   |
| D4  | A resize during bitmap creation changes the capture metadata                     | packages/labkit/src/loupe/sources/pixelSource.ts:150 (createPixelSource capture)  |     2 |     4 | medium   |
| D5  | Split renders give two sibling portals the same React key                        | packages/labkit/src/loupe/sources/renderSource.tsx:67 (RenderSourcePortals)       |     2 |     4 | medium   |
| D6  | Pixel subscriptions stay on the canvas that existed at subscription time         | packages/labkit/src/loupe/sources/pixelSource.ts:89 (createPixelSource subscribe) |     2 |     4 | medium   |
| D7  | An eyedropper with no attached pixel lens cannot sample a captured WebGL source  | packages/labkit/src/loupe/sources/pixelSource.ts:92 (createPixelSource sample)    |     2 |     4 | medium   |
| D8  | The grid assumes square pixels for a canvas stretched unevenly                   | packages/labkit/src/loupe/sources/pixelSource.ts:156 (createPixelSource capture)  |     2 |     3 | medium   |
| D9  | A stack disappearing leaves its last picture on screen                           | packages/labkit/src/loupe/sources/stackSource.ts:94 (createStackSource attach)    |     2 |     4 | medium   |
| D10 | Adding a timed layer leaves existing subscribers disconnected from the clock     | packages/labkit/src/loupe/sources/stackSource.ts:73 (createStackSource subscribe) |     2 |     3 | medium   |
| D11 | The Live stack merges layer-local drawing operations into one canvas             | packages/labkit/src/loupe/sources/stackSource.ts:95 (createStackSource attach)    |     2 |     1 | medium   |
| D12 | Detached render handles can put their slots back into the portal map             | packages/labkit/src/loupe/sources/renderSource.tsx:45 (createRenderSource attach) |     2 |     3 | low      |
| D13 | A scene camera thunk can pan in place without updating the lens                  | packages/labkit/src/loupe/sources/sceneSource.tsx:90 (createSceneSource follow)   |     2 |     4 | medium   |
| D14 | An absent scene is advertised as an available Live source                        | packages/labkit/src/loupe/sources/sceneSource.tsx:66 (createSceneSource)          |     2 |     3 | medium   |
| D15 | One paint exception can stop unrelated cells from painting                       | packages/labkit/src/loupe/sources/frameCell.ts:26 (attachFrameCell run)           |     2 |     2 | medium   |
| D16 | A custom source's video frame is cropped using its element dimensions            | packages/labkit/src/loupe/sourceLens.ts:92 (drawSourceLens)                       |     2 |     2 | low      |
| D17 | Capturing a single offscreen canvas unnecessarily requires a document            | packages/labkit/src/loupe/sources/pixelSource.ts:149 (createPixelSource capture)  |     2 |     1 | low      |
| D18 | A normal stack repaint can leave the grid's edge mask stale                      | packages/labkit/src/loupe/sources/stackSource.ts:73 (createStackSource subscribe) |     2 |     2 | medium   |
| D19 | A connected canvas with no content area is sampled as if it filled the host      | packages/labkit/src/loupe/sourceLens.ts:53 (sourceBoxIn)                          |     3 |     1 | medium   |
| D20 | The scene lens drops the requested DPR                                           | packages/labkit/src/loupe/sources/sceneSource.tsx:73 (createSceneSource)          |     3 |     2 | medium   |
| D21 | Stack magnification and capture can select a different pixel from the eyedropper | packages/labkit/src/loupe/sources/stackSource.ts:40 (captureStack)                |     3 |     2 | low      |
| D22 | A synchronous first redraw can leak a pixel source retain.                       | packages/labkit/src/loupe/sources/pixelSource.ts:73 (createPixelSource)           |     5 |     1 | low      |
