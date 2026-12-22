# core.domains.paths.snap: saturation

Repeated blind reviews of the area `core.domains.paths.snap` (13 files, 1096 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr scour report core.domains.paths.snap` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        9 |   9 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.55 |    $0.08 |     2.2 |
|   3 | codex  |        9 |   3 |       13 |   7 |   6 |       15.7 |    2.7 |    19.8% | $0.49 |    $0.10 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       12 |       13.5 |    1.5 |    11.1% |       – |
| all sources | Chao2     |         4 |       14 |        3.0 |    2.6 |    20.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                              | where                                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Path snap index cache key omits scroll generation, so after scrolling a container the index returns snap targets at the old positions                                               | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:45                              |     1 |     1 | medium   |
| D2  | Path snap index passes the committed node with only the shown pose to nodeSnapGeometry, so a shown data override's displayed path is ignored and snaps follow the committed outline | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:58                              |     – |     0 | low      |
| D3  | Path snapping compares anchors in different parallax coordinate systems                                                                                                             | packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:45 (pathSnapSource)         |     2 |     2 | medium   |
| D4  | Path node data types retain the type of the path they replace                                                                                                                       | packages/core/src/domains/paths/pathNode.ts:20 (PathNodeSpec)                          |     2 |     2 | medium   |
| D5  | Shape regeneration treats an open polygon outline as the generated closed shape                                                                                                     | packages/core/src/domains/paths/shapeGenerator.ts:118 (pathMatches)                    |     2 |     2 | medium   |
| D6  | Outline Stroke measures absolute trim in screen units on a stretched view                                                                                                           | packages/core/src/domains/paths/strokeRegion.ts:34 (strokeRegion)                      |     2 |     1 | medium   |
| D7  | Outline Stroke stretches pixel-sized arrowheads on transformed paths                                                                                                                | packages/core/src/domains/paths/strokeRegion.ts:36 (strokeRegion)                      |     2 |     2 | medium   |
| D8  | Default path editing changes controlled host state during render                                                                                                                    | packages/core/src/domains/paths/usePathEdit.ts:42 (usePathEditState)                   |     2 |     2 | medium   |
| D9  | Set Anchor Field accepts requests that leave their value ambiguous                                                                                                                  | packages/core/src/domains/paths/useAnchorFields.ts:16 (SetAnchorFieldParams)           |     2 |     2 | low      |
| D10 | Path edit draws anchor handles that a singular parent frame makes unusable                                                                                                          | packages/core/src/domains/paths/usePathEdit.ts:73 (usePathEditOverlayLayer)            |     2 |     1 | medium   |
| D11 | The shared snap index exposes hidden Boolean operands                                                                                                                               | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:59 (createSceneSnapIndexer)     |     2 |     1 | medium   |
| D12 | Path layers throw for null node tokens                                                                                                                                              | packages/core/src/domains/paths/pathLayer.ts:119 (createPathLayer)                     |     3 |     1 | low      |
| D13 | The gesture origin suppresses on-path snapping before the origin itself is discarded                                                                                                | packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:45 (pathSnapSource.collect) |     3 |     1 | medium   |
| D14 | Path-only property writes retain a generator that no longer describes the path                                                                                                      | packages/core/src/domains/paths/shapeGenerator.ts:176 (settleShapeGenerator)           |     3 |     1 | medium   |
