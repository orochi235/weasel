# core.canvas.part1_1: saturation

Repeated blind reviews of the area `core.canvas.part1_1` (20 files, 2607 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (14.4%). The next defect should cost about $2.98. `skulkr scour report core.canvas.part1_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.39 |    $0.69 |     1.9 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |   100.0% | $0.46 |    $0.46 |     1.2 |
|   3 | claude |        2 |   1 |        5 |   4 |   1 |       10.3 |    5.3 |    53.3% | $0.50 |    $0.47 |     1.3 |
|   4 | claude |        1 |   0 |        5 |   4 |   0 |        9.5 |    4.5 |    57.1% | $0.57 |    $0.58 |     1.6 |
|   5 | claude |        3 |   1 |        6 |   4 |   1 |       12.4 |    6.4 |    35.6% | $0.72 |    $0.61 |     2.0 |
|   6 | claude |        1 |   0 |        6 |   3 |   2 |        7.9 |    1.9 |    21.5% | $1.32 |    $0.82 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        0 |          – |      – |        – |       – |
| claude      | Chao2     |        28 |       17 |       23.2 |    6.2 |    14.4% |       – |
| all sources | Chao2     |        29 |       17 |       23.2 |    6.2 |    14.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                            | where                                                                                                                                  | first | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | buildSceneLayer's toPose shim spreads the adapter, dropping prototype methods of a class-based adapter                                                                                            | packages/core/src/canvas/buildSceneLayer.ts:226 (buildSceneLayer, hierarchicalAdapter)                                                 |     2 |      4 | medium   |
| D2  | Without toPose, a bare adapter's derived paths read dependencies at local poses while the toPose path composes them                                                                               | packages/core/src/canvas/buildSceneLayer.ts:169 (withAdapterDerivedPaths) / packages/core/src/canvas/adapterDerivedPath.ts:37 (poseOf) |     1 |      2 | medium   |
| D3  | watchThemeOf stops at a shadow root, so a canvas in shadow DOM never hears document theme changes                                                                                                 | packages/core/src/canvas/accentColor.ts:60 (watchThemeOf)                                                                              |     – |      0 | –        |
| D4  | The adapter pick walk picks a child id the adapter has no node for, while the paint walk skips that id and its subtree                                                                            | packages/core/src/canvas/adapterPickSource.ts:40 (nodeOf), :55 (order/visit)                                                           |     – |      0 | –        |
| D5  | The scene slot's objects path records debug bounds for culled nodes and records origins at the stored pose, unlike the tree path                                                                  | packages/core/src/canvas/buildSceneLayer.ts:245 (buildSceneLayer, cfg.objects branch)                                                  |     – |      0 | –        |
| D6  | A <CanvasView>'s chrome hit radii ignore the targets.*Px kit settings that the surface's chrome uses                                                                                              | packages/core/src/canvas/affordanceAt.ts:70 (chromeAffordances)                                                                        |     – |      0 | –        |
| D7  | A bare scene slot's shapes option reaches clips and LOD but not the painter lookup, so slot shapes are not painted by their painters                                                              | packages/core/src/canvas/buildSceneLayer.ts:192 (buildSceneLayer, filteredDrawOne) and :247 (objects path)                             |     – |      0 | –        |
| D8  | adapterPickSource picks nodes on a layer the adapter reports visible: false, which buildSceneTree never paints                                                                                    | packages/core/src/canvas/adapterPickSource.ts:52 (adapterPickSource → order/visit)                                                     |     – |      0 | –        |
| D9  | useChromeColor's changed subscription, made before the canvas element mounts, watches only <html> permanently and never re-targets the canvas's theme scope                                       | packages/core/src/canvas/accentColor.ts:65 (watchThemeOf), :85 (useChromeColor)                                                        |     – |      0 | –        |
| D10 | nodeShapeEntries' doc comment states an evaluation order that contradicts the order the module actually uses                                                                                      | packages/core/src/canvas/NodeShape.ts:271 (nodeShapeEntries)                                                                           |     – |      0 | –        |
| D11 | GestureReason places the refusal tag from the view and element rect, ignoring the canvas's clientToWorld override that the dev HUDs honor, so the tag lands in the wrong place                    | packages/core/src/canvas/GestureReason.tsx:50 (GestureReason, surface source toCanvas)                                                 |     5 |      1 | low      |
| D12 | Under a rotated container, an adapter-resolved derived path gets the inherited rotation applied twice, while the scene path undoes it                                                             | packages/core/src/canvas/buildSceneLayer.ts:133 (withAdapterDerivedPaths)                                                              |     – |      0 | –        |
| D13 | Dev HUDs decide whether the pointer is in the canvas from the bounding rect, while world coordinates come from the layout box or toWorld, so the two disagree on a transformed or bordered canvas | packages/core/src/canvas/PickHud.tsx:72 (PickHud onMove); packages/core/src/canvas/CursorCoordsHud.tsx:104 (CursorCoordsHud onMove)    |     – |      0 | –        |
| D14 | A cfg.objects scene slot never applies level of detail, so painter LOD ladders never switch rungs there                                                                                           | packages/core/src/canvas/buildSceneLayer.ts:256 (buildSceneLayer, cfg.objects branch)                                                  |     – |      0 | –        |
| D15 | DrawCanvas paints its screen-space background under the view matrix, so a world-unit gradient background moves with the view                                                                      | packages/core/src/canvas/DrawCanvas.tsx:80 (DrawCanvas paint)                                                                          |     1 |      1 | low      |
| D16 | PickHud and CursorCoordsHud recompute only on pointer move, so their readout goes stale when the view pans or zooms while the pointer stays still                                                 | packages/core/src/canvas/PickHud.tsx:69 (PickHud, onMove effect); packages/core/src/canvas/CursorCoordsHud.tsx:95                      |     2 |      2 | low      |
| D17 | A tile source's bounds method is passed unbound, so a class-based source loses its this                                                                                                           | packages/core/src/canvas/buildSceneLayer.ts:298 (buildSceneLayers)                                                                     |     3 |      1 | low      |
