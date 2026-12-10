# core.canvas.views: saturation

Repeated blind reviews of the area `core.canvas.views` (20 files, 2629 lines) at the frozen commit
`fb21e432a3`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.95. `skulkr scour report core.canvas.views` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.06 |    $0.35 |     1.6 |
|   2 | claude |        2 |   1 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.57 |    $0.41 |     1.3 |
|   3 | claude |        3 |   3 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $1.19 |    $0.40 |     3.4 |
|   4 | claude |        1 |   0 |        7 |   6 |   0 |       18.3 |   11.3 |    58.8% | $0.66 |    $0.50 |     1.8 |
|   5 | claude |        1 |   0 |        7 |   6 |   0 |       19.0 |   12.0 |    54.5% | $0.78 |    $0.61 |     2.1 |
|   6 | claude |        1 |   0 |        7 |   6 |   0 |       19.5 |   12.5 |    50.5% | $0.76 |    $0.72 |     2.2 |
|   7 | claude |        1 |   0 |        7 |   5 |   1 |       11.3 |    4.3 |    39.1% | $0.62 |    $0.81 |     1.5 |
|   8 | claude |        2 |   0 |        7 |   5 |   0 |       15.8 |    8.8 |    33.3% | $0.60 |    $0.89 |     1.6 |
|   9 | claude |        4 |   3 |       10 |   8 |   0 |       34.9 |   24.9 |    42.9% | $0.83 |    $0.71 |     2.4 |
|  10 | claude |        2 |   1 |       11 |   9 |   0 |       43.4 |   32.4 |    43.8% | $0.59 |    $0.70 |     1.6 |
|  11 | claude |        2 |   0 |       11 |   8 |   1 |       23.7 |   12.7 |    35.5% | $0.57 |    $0.75 |     1.5 |
|  12 | claude |        2 |   1 |       12 |   9 |   1 |       28.5 |   16.5 |    36.8% | $0.52 |    $0.73 |     1.3 |
|  13 | claude |        3 |   2 |       14 |  11 |   1 |       39.4 |   25.4 |    40.1% | $0.71 |    $0.67 |     1.9 |
|  14 | claude |        4 |   2 |       16 |  11 |   3 |       34.7 |   18.7 |    33.0% | $0.70 |    $0.63 |     2.2 |
|  15 | claude |        3 |   1 |       17 |  12 |   3 |       39.4 |   22.4 |    33.1% | $0.48 |    $0.62 |     1.2 |
|  16 | claude |        3 |   1 |       18 |  12 |   4 |       34.9 |   16.9 |    30.2% | $0.50 |    $0.62 |     1.5 |
|  17 | claude |        3 |   1 |       19 |  12 |   5 |       32.6 |   13.6 |    27.8% | $0.59 |    $0.62 |     1.5 |
|  18 | claude |        3 |   0 |       19 |  12 |   3 |       41.7 |   22.7 |    26.5% | $0.71 |    $0.65 |     1.9 |
|  19 | claude |        1 |   0 |       19 |  12 |   3 |       41.7 |   22.7 |    25.9% | $0.83 |    $0.70 |     2.5 |
|  20 | claude |        1 |   0 |       19 |  12 |   3 |       41.8 |   22.8 |    25.4% | $0.72 |    $0.74 |     1.8 |
|  21 | claude |        2 |   1 |       20 |  13 |   3 |       46.8 |   26.8 |    26.5% | $0.80 |    $0.74 |     2.0 |
|  22 | claude |        5 |   2 |       22 |  14 |   4 |       45.4 |   23.4 |    25.7% | $0.54 |    $0.70 |     1.6 |
|  23 | claude |        3 |   1 |       23 |  15 |   4 |       49.9 |   26.9 |    26.2% | $0.72 |    $0.70 |     2.2 |
|  24 | claude |        2 |   0 |       23 |  14 |   5 |       41.8 |   18.8 |    23.4% | $0.60 |    $0.72 |     1.7 |
|  25 | claude |        4 |   1 |       24 |  15 |   4 |       51.0 |   27.0 |    23.7% | $0.62 |    $0.72 |     1.5 |
|  26 | claude |        1 |   1 |       25 |  16 |   4 |       55.8 |   30.8 |    24.9% | $0.49 |    $0.71 |     1.3 |
|  27 | claude |        1 |   0 |       25 |  16 |   4 |       55.8 |   30.8 |    24.5% | $0.55 |    $0.73 |     1.5 |
|  28 | claude |        2 |   0 |       25 |  16 |   3 |       66.1 |   41.1 |    23.9% | $0.59 |    $0.76 |     1.8 |
|  29 | claude |        3 |   1 |       26 |  17 |   3 |       72.5 |   46.5 |    24.3% | $0.64 |    $0.75 |     1.6 |
|  30 | claude |        1 |   0 |       26 |  17 |   3 |       72.6 |   46.6 |    24.0% | $0.70 |    $0.78 |     1.8 |
|  31 | claude |        2 |   1 |       27 |  18 |   3 |       79.3 |   52.3 |    24.7% | $1.10 |    $0.79 |     2.5 |
|  32 | claude |        2 |   0 |       27 |  17 |   4 |       62.0 |   35.0 |    22.6% | $0.98 |    $0.83 |     2.7 |
|  33 | claude |        1 |   1 |       28 |  18 |   4 |       67.3 |   39.3 |    23.7% | $1.04 |    $0.83 |     2.8 |
|  34 | claude |        1 |   1 |       29 |  19 |   4 |       72.8 |   43.8 |    24.7% | $0.66 |    $0.83 |     1.5 |
|  35 | claude |        3 |   1 |       30 |  20 |   4 |       78.6 |   48.6 |    25.0% | $0.95 |    $0.83 |     2.3 |
|  36 | claude |        1 |   0 |       30 |  20 |   4 |       78.6 |   48.6 |    24.7% | $0.69 |    $0.86 |     1.7 |
|  37 | claude |        2 |   0 |       30 |  20 |   4 |       78.6 |   48.6 |    24.1% | $0.69 |    $0.88 |     2.0 |
|  38 | claude |        2 |   0 |       30 |  20 |   4 |       78.7 |   48.7 |    23.6% | $0.75 |    $0.90 |     1.9 |
|  39 | claude |        1 |   0 |       30 |  20 |   4 |       78.7 |   48.7 |    23.3% | $0.64 |    $0.92 |     1.6 |
|  40 | claude |        3 |   1 |       31 |  21 |   4 |       84.7 |   53.7 |    23.6% | $0.88 |    $0.92 |     2.7 |
|  41 | codex  |        1 |   1 |       32 |  22 |   4 |       91.0 |   59.0 |    24.5% | $0.24 |    $0.90 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources    | Chao2     |        41 |       32 |       41.0 |   59.0 |    24.5% |       – |
| claude × codex | Chapman   |         – |       32 |       63.0 |   31.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                        | where                                                                                              | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | adapterPickSource copies every node per walk, so every per-node pick memo misses on every query                                                               | packages/core/src/canvas/adapterPickSource.ts:45 (nodeOf)                                          |     1 |      1 |     0 | medium   |
| D2  | adapterPickSource's tree walk has no cycle guard, though parentsOf has one                                                                                    | packages/core/src/canvas/adapterPickSource.ts:58 (order / visit)                                   |     1 |      1 |     0 | low      |
| D3  | watchThemeOf keeps watching the first element it found, after the canvas element is replaced                                                                  | packages/core/src/canvas/accentColor.ts:76 (watchThemeOf)                                          |     1 |     30 |     0 | low      |
| D4  | adapterPickSource ignores layer locks, so a node on a locked scene layer stays pickable                                                                       | packages/core/src/canvas/adapterPickSource.ts:65 (adapterPickSource, order)                        |     2 |      8 |     0 | medium   |
| D5  | buildSceneLayer's objects path culls a node by its full-paint box even when LOD draws it at a coarser rung                                                    | packages/core/src/canvas/buildSceneLayer.ts:266 (buildSceneLayer, draw, cfg.objects loop)          |     3 |      2 |     0 | low      |
| D6  | buildSceneLayer's objects path picks a node's LOD rung from its undrawn pose while the tree path uses its drawn pose                                          | packages/core/src/canvas/buildSceneLayer.ts:263 (buildSceneLayer, draw, cfg.objects loop)          |     3 |      3 |     0 | low      |
| D7  | PickHud names the surface's pick rather than the click's while the pointer is over a CanvasView                                                               | packages/core/src/canvas/PickHud.tsx:59 (PickHud, useHudPointer callback)                          |     3 |      1 |     0 | low      |
| D8  | adapterPickSource picks a composing adapter's nodes at their local pose while the scene slot paints them at the composed pose                                 | packages/core/src/canvas/adapterPickSource.ts:43 (adapterPickSource, worldPose)                    |     9 |      1 |     0 | medium   |
| D9  | Theme watcher fires on every canvas resize because the canvas's own inline size custom properties count as a token override                                   | packages/core/src/canvas/accentColor.ts:30 (themeChanged / customPropertiesOf)                     |     9 |      2 |     0 | low      |
| D10 | Canvas leaves its helpers and debug sink in the caller's refs after it unmounts                                                                               | packages/core/src/canvas/Canvas.tsx:139 (CanvasInner, insertion effect)                            |     9 |      1 |     0 | low      |
| D11 | PickHud's id list goes stale when the scene changes while the pointer stays still, because it only recomputes on pointer movement                             | packages/core/src/canvas/PickHud.tsx:63 (PickHud, via useHudPointer)                               |    10 |      5 |     0 | low      |
| D12 | Trim hit-test reads a flipped rect's outline differently depending on whether the pose has a frame                                                            | packages/core/src/canvas/NodeShape.ts:263 (trimmedOutlineOf)                                       |    12 |      1 |     0 | low      |
| D13 | An inline color-scheme change on an ancestor is not detected as a theme change                                                                                | packages/core/src/canvas/accentColor.ts:24 (themeChanged)                                          |    13 |      1 |     0 | low      |
| D14 | The gesture reason tag is placed off screen near the viewport's right or bottom edge                                                                          | packages/core/src/canvas/GestureReason.tsx:118 (placeFixedAt)                                      |    13 |      2 |     0 | low      |
| D15 | watchThemeOf's stylesheet observer misses stylesheet changes inside the shadow roots it claims to cover                                                       | packages/core/src/canvas/accentColor.ts:91 (watchThemeOf, sheets observer)                         |    14 |      2 |     0 | low      |
| D16 | adapterPickSource reads hidden/locked off a spread copy of the node, so gates defined on the prototype are lost and such nodes stay pickable                  | packages/core/src/canvas/adapterPickSource.ts:46 (nodeOf)                                          |    14 |      7 |     0 | low      |
| D17 | toPose shim built with Object.create breaks adapters that use private fields or write to `this`                                                               | packages/core/src/canvas/buildSceneLayer.ts:244 (buildSceneLayer draw, hierarchicalAdapter)        |    15 |      6 |     0 | medium   |
| D18 | With atPointer, the gesture reason tag stays hidden until the pointer moves                                                                                   | packages/core/src/canvas/GestureReason.tsx:58 (GestureReason)                                      |    16 |      1 |     0 | low      |
| D19 | recordDebug dereferences the pose without a guard, so a debug sink throws when a node has no pose                                                             | packages/core/src/canvas/buildSceneLayer.ts:283 (recordDebug)                                      |    17 |      1 |     0 | low      |
| D20 | A view's layer gate replaces the adapter's own visible:false layer filter instead of combining with it, so nodes on hidden layers become pickable             | packages/core/src/canvas/adapterPickSource.ts:76 (adapterPickSource)                               |    21 |      1 |     0 | medium   |
| D21 | The merge of provided entries, minus those that `own` overrides, then `own`, is written out twice instead of once                                             | packages/core/src/canvas/ambientContributions.tsx:41 (useWithProvidedAmbient), :54 (withOverrides) |    22 |      1 |     0 | low      |
| D22 | DrawCanvas defines its own IDENTITY_VIEW next to the exported one, so the same constant is defined twice                                                      | packages/core/src/canvas/DrawCanvas.tsx:60                                                         |    22 |      1 |     0 | low      |
| D23 | buildSceneLayer's objects path paints nodes flagged hidden                                                                                                    | packages/core/src/canvas/buildSceneLayer.ts:279 (buildSceneLayer, draw, cfg.objects loop)          |    23 |      1 |     0 | low      |
| D24 | adapterPickSource treats a layer with no `visible` field as hidden, where nodeGates treats it as shown, so its nodes become unpickable                        | packages/core/src/canvas/adapterPickSource.ts:74 (adapterPickSource → order)                       |    25 |      1 |     0 | low      |
| D25 | A bare adapter's pick order ignores scene-layer order, so a node on a higher layer is picked beneath a node it paints over                                    | packages/core/src/canvas/adapterPickSource.ts:58 (adapterPickSource, order)                        |    26 |      1 |     0 | medium   |
| D26 | The painter memo is keyed on `data` alone, so a node that changes `kind` but keeps the same `data` keeps its old painter                                      | packages/core/src/canvas/NodeShape.ts:107 (findNodeShape)                                          |    29 |      1 |     0 | low      |
| D27 | anchorStateFrom passes the dep's empty-string "not editing" id through as an edited id, so selected paths offer no anchor hits                                | packages/core/src/canvas/affordanceAt.ts:104 (anchorStateFrom)                                     |    31 |      1 |     0 | medium   |
| D28 | GestureReason places a CanvasView's reason tag using the canvas rect, ignoring the surface's own clientToWorld conversion, so the tag lands at the wrong spot | packages/core/src/canvas/GestureReason.tsx:76 (GestureReason, registry-view sources.push)          |    33 |      1 |     0 | low      |
| D29 | Adapter-resolved dependencies carry no `children`, so a boolean group's group operand vanishes when there is no scene                                         | packages/core/src/canvas/adapterDerivedPath.ts:41 (adapterDerivedPathOf, depOf)                    |    34 |      1 |     0 | low      |
| D30 | A derived node's dependency under a frame is read at its local pose when the adapter has neither getParent nor a parent field                                 | packages/core/src/canvas/buildSceneLayer.ts:190 (toPoseReads, frames.getParent)                    |    35 |      1 |     0 | low      |
| D31 | A theme switched by an attribute other than data-wzl-* or class (e.g. data-theme) is not detected as a theme change                                           | packages/core/src/canvas/accentColor.ts:17 (THEME_ATTRIBUTE / themeChanged)                        |    40 |      1 |     0 | low      |
| D32 | Theme scope walk skips a slotted canvas's slot ancestors in the shadow tree, so class changes on wrappers there leave the accent stale                        | packages/core/src/canvas/accentColor.ts:54 (themeScopeOf)                                          |    41 |      0 |     1 | low      |
