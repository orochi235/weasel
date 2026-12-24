# core.core.scene.tree: saturation

Repeated blind reviews of the area `core.core.scene.tree` (16 files, 1191 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report core.core.scene.tree` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.98 |        – |     2.1 |
|   2 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.38 |        – |     1.1 |
|   3 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.83 |    $2.18 |     2.7 |
|   4 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.49 |    $2.67 |     1.6 |
|   5 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $1.19 |    $3.86 |     3.8 |
|   6 | codex  |        1 |   1 |        2 |   2 |   0 |        2.8 |    0.8 |    71.4% | $0.22 |    $2.04 |     0.2 |
|   7 | codex  |        3 |   3 |        5 |   5 |   0 |       13.6 |    8.6 |    92.3% | $0.16 |    $0.85 |     0.2 |
|   8 | codex  |        4 |   3 |        8 |   7 |   1 |       17.2 |    9.2 |    74.7% | $0.36 |    $0.58 |     1.5 |
|   9 | codex  |        4 |   2 |       10 |   8 |   1 |       22.4 |   12.4 |    59.7% | $0.37 |    $0.50 |     1.5 |
|  10 | codex  |        7 |   2 |       12 |   7 |   3 |       19.4 |    7.4 |    32.0% | $0.37 |    $0.44 |     1.6 |
|  11 | codex  |        7 |   2 |       14 |   7 |   3 |       21.4 |    7.4 |    23.9% | $0.39 |    $0.41 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       12 |       15.3 |    3.3 |    15.4% |       – |
| all sources    | Chao2     |        12 |       14 |       11.0 |   13.0 |    48.1% |       – |
| claude × codex | Chapman   |         – |       14 |       27.0 |   13.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                            | where                                                                    | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | unionOfChildrenVia resolves each child's descriptor from the DerivedDep wrapper, not the child node                                                                                               | packages/core/src/core/scene/unionOfChildren.ts:26 (unionOfChildrenVia)  |     3 |      1 |     0 | medium   |
| D2  | A bare add notifies scene subscribers before its inline function fields are patched onto the live node, and the later patch sends no second notification                                          | packages/core/src/core/scene/treeEdits.ts:140                            |     6 |      0 |     1 | medium   |
| D3  | A bare scene.add() notifies subscribers before the new node's unregistered inline function fields are patched on, and the later patch sends no notification                                       | packages/core/src/core/scene/treeEdits.ts:140 (add)                      |     7 |      0 |     1 | medium   |
| D4  | Loading a version 1 or 2 scene localizes children against the parent's authored pose rather than its derived pose, shifting children of a container whose pose derives from explicit dependencies | packages/core/src/core/scene/worldSave.ts:46 (localizeWorldPoses)        |     7 |      0 |     1 | medium   |
| D5  | A held childrenOf() view of a group with no child list yet is a standalone empty array that never reflects the first child added                                                                  | packages/core/src/core/scene/treeReads.ts:28 (childrenOf)                |     7 |      0 |     5 | medium   |
| D6  | Undo can skip an add solely because the new node depends on itself                                                                                                                                | packages/core/src/core/scene/treeChecks.ts:36 (newlyDependedOn)          |     8 |      0 |     2 | low      |
| D7  | A missing id can expand to live nodes in the public removal closure                                                                                                                               | packages/core/src/core/scene/treeEdits.ts:153 (removalClosure)           |     8 |      0 |     2 | low      |
| D8  | childrenOf documents paint order but returns sibling order across layers                                                                                                                          | packages/core/src/core/scene/types.ts:121 (Scene.childrenOf)             |     8 |      0 |     3 | low      |
| D9  | Redoing a removal can erase an untracked reparent                                                                                                                                                 | packages/core/src/core/scene/treeChecks.ts:85 (cannotTake)               |     9 |      0 |     3 | medium   |
| D10 | Descendant layout effects can write during the read-only transition                                                                                                                               | packages/core/src/core/scene/useEditingSession.ts:22 (useEditingSession) |     9 |      0 |     3 | medium   |
| D11 | hasChildren narrows readonly arrays to mutable arrays                                                                                                                                             | packages/core/src/core/scene/treeShape.ts:9 (hasChildren)                |    10 |      0 |     2 | medium   |
| D12 | Redoing a removal discards untracked changes to the removed nodes on the next undo                                                                                                                | packages/core/src/core/scene/treeChecks.ts:85 (cannotTake)               |    10 |      0 |     1 | medium   |
| D13 | Hook-created sessions stop following their source's read-only switch until the host renders                                                                                                       | packages/core/src/core/scene/useEditingSession.ts:18 (useEditingSession) |    11 |      0 |     1 | medium   |
| D14 | Default composition can return a pose outside its declared type                                                                                                                                   | packages/core/src/core/scene/useSceneOptions.ts:13 (UseSceneOptions)     |    11 |      0 |     1 | medium   |
