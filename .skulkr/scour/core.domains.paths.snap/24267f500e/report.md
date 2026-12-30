# core.domains.paths.snap: saturation

Repeated blind reviews of the area `core.domains.paths.snap` (14 files, 1096 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr ledger report core.domains.paths.snap` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        9 |   9 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.55 |    $0.08 |     2.2 |
|   3 | codex  |        9 |   3 |       13 |   7 |   6 |       15.7 |    2.7 |    19.8% | $0.49 |    $0.10 |     1.9 |
|   4 | codex  |        9 |   8 |       21 |  15 |   5 |       37.9 |   16.9 |    43.8% | $0.66 |    $0.09 |     3.7 |
|   5 | codex  |        7 |   3 |       24 |  15 |   8 |       35.3 |   11.3 |    33.8% | $0.60 |    $0.11 |     2.7 |
|   6 | codex  |       10 |   5 |       29 |  17 |  10 |       41.0 |   12.0 |    30.6% | $0.64 |    $0.11 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       17 |       23.7 |    6.7 |    25.6% |       – |
| all sources | Chao2     |         7 |       30 |        6.0 |   11.3 |    29.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                              | where                                                                                          | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Path snap index cache key omits scroll generation, so after scrolling a container the index returns snap targets at the old positions                                               | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:45                                      |     1 |     1 | medium   |
| D2  | Path snap index passes the committed node with only the shown pose to nodeSnapGeometry, so a shown data override's displayed path is ignored and snaps follow the committed outline | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:58                                      |     – |     0 | low      |
| D3  | Path snapping compares anchors in different parallax coordinate systems                                                                                                             | packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:45 (pathSnapSource)                 |     2 |     5 | medium   |
| D4  | Path node data types retain the type of the path they replace                                                                                                                       | packages/core/src/domains/paths/pathNode.ts:20 (PathNodeSpec)                                  |     2 |     2 | medium   |
| D5  | Shape regeneration treats an open polygon outline as the generated closed shape                                                                                                     | packages/core/src/domains/paths/shapeGenerator.ts:118 (pathMatches)                            |     2 |     2 | medium   |
| D6  | Outline Stroke measures absolute trim in screen units on a stretched view                                                                                                           | packages/core/src/domains/paths/strokeRegion.ts:34 (strokeRegion)                              |     2 |     1 | medium   |
| D7  | Outline Stroke stretches pixel-sized arrowheads on transformed paths                                                                                                                | packages/core/src/domains/paths/strokeRegion.ts:36 (strokeRegion)                              |     2 |     2 | medium   |
| D8  | Default path editing changes controlled host state during render                                                                                                                    | packages/core/src/domains/paths/usePathEdit.ts:42 (usePathEditState)                           |     2 |     2 | medium   |
| D9  | Set Anchor Field accepts requests that leave their value ambiguous                                                                                                                  | packages/core/src/domains/paths/useAnchorFields.ts:16 (SetAnchorFieldParams)                   |     2 |     2 | low      |
| D10 | Path edit draws anchor handles that a singular parent frame makes unusable                                                                                                          | packages/core/src/domains/paths/usePathEdit.ts:73 (usePathEditOverlayLayer)                    |     2 |     1 | medium   |
| D11 | The shared snap index exposes hidden Boolean operands                                                                                                                               | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:59 (createSceneSnapIndexer)             |     2 |     1 | medium   |
| D12 | Path layers throw for null node tokens                                                                                                                                              | packages/core/src/domains/paths/pathLayer.ts:119 (createPathLayer)                             |     3 |     1 | low      |
| D13 | The gesture origin suppresses on-path snapping before the origin itself is discarded                                                                                                | packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:45 (pathSnapSource.collect)         |     3 |     1 | medium   |
| D14 | Path-only property writes retain a generator that no longer describes the path                                                                                                      | packages/core/src/domains/paths/shapeGenerator.ts:176 (settleShapeGenerator)                   |     3 |     1 | medium   |
| D15 | Path nodes can claim a custom layer while the mark is placed on the default layer                                                                                                   | packages/core/src/domains/paths/pathNode.ts:49 (pathNode)                                      |     4 |     3 | medium   |
| D16 | Path snapping uses stored visibility when an override changes what draws                                                                                                            | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:53 (createSceneSnapIndexer)             |     4 |     1 | medium   |
| D17 | Derived marks snap to their stored geometry or offer no snap targets                                                                                                                | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:61 (createSceneSnapIndexer)             |     4 |     2 | medium   |
| D18 | Boolean results offer no snap targets                                                                                                                                               | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:60 (createSceneSnapIndexer)             |     4 |     2 | medium   |
| D19 | Function stroke color overrides skip colors supplied by getStroke                                                                                                                   | packages/core/src/domains/paths/pathLayer.ts:133 (createPathLayer)                             |     4 |     2 | medium   |
| D20 | A constraint selection discarded by undo can return on redo                                                                                                                         | packages/core/src/domains/paths/selectedMark.ts:26 (heldMark)                                  |     4 |     1 | low      |
| D21 | Anchor fields miss changes announced by an external path-edit host                                                                                                                  | packages/core/src/domains/paths/useAnchorFields.ts:51 (useAnchorFields)                        |     4 |     2 | medium   |
| D22 | A rectangular drawn pose is discarded when an extension reads drawnPath                                                                                                             | packages/core/src/domains/paths/pathEditingOverlayLayer.ts:112 (createPathEditingOverlayLayer) |     4 |     1 | low      |
| D23 | Path snapping offers anchors that are clipped out by a parent and so are not visible                                                                                                | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:60 (createSceneSnapIndexer)             |     5 |     2 | medium   |
| D24 | A fixed color override can erase a valid base palette after an anchor edit                                                                                                          | packages/core/src/domains/paths/pathLayer.ts:141 (createPathLayer)                             |     5 |     1 | medium   |
| D25 | Zoom can turn a satisfied path constraint into a visible conflict in the path edit overlay                                                                                          | packages/core/src/domains/paths/usePathEdit.ts:93 (usePathEditOverlayLayer)                    |     5 |     1 | medium   |
| D26 | The own-geometry probe can start away from the nearest outline point                                                                                                                | packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:85 (ownGeometryAt)                  |     6 |     1 | medium   |
| D27 | Repeated content has no path snap targets at the copies                                                                                                                             | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:61 (createSceneSnapIndexer)             |     6 |     1 | medium   |
| D28 | The overlay and Delete can disagree about a selected extension mark                                                                                                                 | packages/core/src/domains/paths/usePathEdit.ts:109 (usePathEditOverlayLayer)                   |     6 |     1 | medium   |
| D29 | Outlining the painted parts of a marker-only stroke invents a ribbon                                                                                                                | packages/core/src/domains/paths/strokeRegion.ts:70 (strokePartsOfLocal)                        |     6 |     1 | low      |
| D30 | An explicit node ID can collide with an anonymous node's animation key                                                                                                              | packages/core/src/domains/paths/pathLayer.ts:85 (tokenId)                                      |     6 |     1 | low      |
