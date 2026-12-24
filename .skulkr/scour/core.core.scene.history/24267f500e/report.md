# core.core.scene.history: saturation

Repeated blind reviews of the area `core.core.scene.history` (17 files, 2064 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.18. `skulkr scour report core.core.scene.history` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.06 |    $1.06 |     1.9 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $1.36 |    $0.81 |     2.4 |
|   3 | claude |        3 |   3 |        6 |   6 |   0 |       16.0 |   10.0 |    83.3% | $0.82 |    $0.54 |     2.4 |
|   4 | claude |        5 |   2 |        8 |   5 |   3 |       11.1 |    3.1 |    32.5% | $0.93 |    $0.52 |     2.9 |
|   5 | claude |        2 |   0 |        8 |   4 |   3 |       10.1 |    2.1 |    22.4% | $0.96 |    $0.64 |     2.6 |
|   6 | claude |        2 |   0 |        8 |   4 |   2 |       11.3 |    3.3 |    23.8% | $0.68 |    $0.73 |     2.1 |
|   7 | claude |        2 |   1 |        9 |   5 |   2 |       14.4 |    5.4 |    27.6% | $0.79 |    $0.73 |     2.7 |
|   8 | claude |        3 |   1 |        9 |   4 |   3 |       11.3 |    2.3 |    18.3% | $1.15 |    $0.86 |     3.2 |
|   9 | codex  |        0 |   0 |        9 |   4 |   3 |       11.4 |    2.4 |    18.7% | $0.22 |    $0.89 |     0.1 |
|  10 | codex  |        4 |   2 |       11 |   4 |   5 |       12.4 |    1.4 |    13.6% | $0.02 |    $0.73 |     0.3 |
|  11 | codex  |       13 |   6 |       17 |   8 |   4 |       24.3 |    7.3 |    20.8% | $0.36 |    $0.49 |     2.3 |
|  12 | codex  |       10 |  10 |       27 |  18 |   4 |       64.1 |   37.1 |    38.4% | $0.41 |    $0.32 |     1.8 |
|  13 | codex  |        8 |   1 |       28 |  12 |  11 |       34.0 |    6.0 |    19.6% | $0.47 |    $0.33 |     2.5 |
|  14 | codex  |       11 |   3 |       31 |  14 |   6 |       46.2 |   15.2 |    20.8% | $0.44 |    $0.31 |     2.0 |
|  15 | codex  |        7 |   2 |       33 |  16 |   5 |       56.9 |   23.9 |    21.6% | $0.45 |    $0.31 |     2.2 |
|  16 | codex  |        7 |   3 |       36 |  19 |   5 |       69.8 |   33.8 |    23.5% | $0.42 |    $0.29 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       19 |       41.0 |   22.0 |    24.5% |       – |
| all sources    | Chao2     |        17 |       36 |       16.0 |   34.0 |    23.6% |       – |
| claude × codex | Chapman   |         – |       36 |       63.0 |   27.0 |        – |       4 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                          | where                                                                                                                                  | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | `kit:add` and `kit:remove` apply change state before a step that can throw, so a failed replay leaves a half-applied op the rollback never sees | packages/core/src/core/scene/kitOps.ts:197 (registerAdd apply), packages/core/src/core/scene/kitOps.ts:236 (registerRemove apply)      |     1 |      3 |     2 | high     |
| D2  | Undo/redo on a journal set through setActiveJournalAccessor but not opened via scene.history runs without replay or notify                      | packages/core/src/core/scene/historyFacade.ts:112 (methods.undo / methods.redo)                                                        |     2 |      2 |     0 | medium   |
| D3  | Cycle guard `resolving` is one module-wide set of bare NodeIds shared across scenes and readings, so it can flag false cycles                   | packages/core/src/core/scene/effectivePose.ts:71 (resolving / derivedPoseIn)                                                           |     2 |      2 |     1 | medium   |
| D4  | A journal opened through an editing session's history records and restores the document's selection instead of the session's                    | packages/core/src/core/scene/editingSession.ts:103 (createEditingSession / wrapped)                                                    |     3 |      1 |     2 | medium   |
| D5  | idsNamedBy throws on a removal op whose nodes holds a non-object, after the engine has already replaced the stacks                              | packages/core/src/core/scene/historyIds.ts:16 (idsNamedBy)                                                                             |     3 |      5 |     0 | low      |
| D6  | kit:removeLayer revert inserts a layer without the duplicate-id check kit:addLayer performs                                                     | packages/core/src/core/scene/layerOps.ts:63 (kit:removeLayer revert)                                                                   |     3 |      1 |     0 | low      |
| D7  | kit:move can throw partway through and leave a half-moved node that the rollback never undoes                                                   | packages/core/src/core/scene/kitOps.ts:72 (movesNode)                                                                                  |     4 |      1 |     2 | high     |
| D8  | kit:setLayer revert puts a node on a layer the scene may not hold, without checking that the layer exists                                       | packages/core/src/core/scene/kitOps.ts:99 (registerSetLayer revert)                                                                    |     4 |      1 |     0 | low      |
| D9  | history.canUndo() answers from the open journal while undoDepth()/entries() answer from the engine, so the answers disagree                     | packages/core/src/core/scene/historyFacade.ts:184 (createSceneHistory, history object)                                                 |     7 |      2 |     0 | medium   |
| D10 | restoreHistory, clear, prune and switchBranch run while a journal is open, though jumpToHistoryIndex and goto refuse to                         | packages/core/src/core/scene/historyFacade.ts:146 (methods.restoreHistory), :170-176 (history.clear / prune / switchBranch / dropRedo) |     8 |      1 |     1 | medium   |
| D11 | Replaying a layer deletion can leave nodes on the deleted layer and omit them from render order.                                                | packages/core/src/core/scene/layerOps.ts:62                                                                                            |    10 |      0 |     2 | high     |
| D12 | Undoing a layer move can place a child's layer below its parent's layer.                                                                        | packages/core/src/core/scene/layerOps.ts:74                                                                                            |    10 |      0 |     2 | medium   |
| D13 | A document dependency exposes the live scene through its scene member.                                                                          | packages/core/src/core/scene/effectivePose.ts:297 (SceneDep.scene)                                                                     |    11 |      0 |     1 | medium   |
| D14 | Replaying the inverse of a removal silently overwrites an existing node.                                                                        | packages/core/src/core/scene/kitOps.ts:264 (registerRemove)                                                                            |    11 |      0 |     1 | high     |
| D15 | Pruning restored history leaves deleted nodes' IDs reserved.                                                                                    | packages/core/src/core/scene/historyFacade.ts:172 (createSceneHistory)                                                                 |    11 |      0 |     1 | low      |
| D16 | Editing session subscribers receive selection changes from the default session.                                                                 | packages/core/src/core/scene/editingSession.ts:80 (sessionMembers)                                                                     |    11 |      0 |     1 | low      |
| D17 | Derived pose resolution calls custom childrenOf methods without their receiver.                                                                 | packages/core/src/core/scene/effectivePose.ts:110 (derivedPoseIn)                                                                      |    11 |      0 |     1 | low      |
| D18 | Resolving inherited paint yields a value outside the declared return type.                                                                      | packages/core/src/core/scene/inheritedPaint.ts:112 (ResolvedPaintFields)                                                               |    11 |      0 |     1 | low      |
| D19 | A suspended journal cannot be resumed through another session over the same document                                                            | packages/core/src/core/scene/editingSession.ts:112 (actingHistory)                                                                     |    12 |      0 |     5 | medium   |
| D20 | Persisted layout edits turn unregistered strategies into layout removal                                                                         | packages/core/src/core/scene/fieldEdits.ts:125 (setLayout)                                                                             |    12 |      0 |     3 | medium   |
| D21 | Switching a container to child-derived bounds shifts its existing children                                                                      | packages/core/src/core/scene/fieldEdits.ts:100 (setDependsOn)                                                                          |    12 |      0 |     1 | medium   |
| D22 | Normal history eviction leaves restored node IDs reserved                                                                                       | packages/core/src/core/scene/historyFacade.ts:218 (namesNode)                                                                          |    12 |      0 |     3 | low      |
| D23 | Replaying a peer move can create a parent cycle                                                                                                 | packages/core/src/core/scene/kitOps.ts:71 (movesNode)                                                                                  |    12 |      0 |     5 | high     |
| D24 | Replaying a peer relayer can place a child below its parent                                                                                     | packages/core/src/core/scene/kitOps.ts:90 (registerSetLayer)                                                                           |    12 |      0 |     5 | medium   |
| D25 | Replaying a peer add can create a node on a missing layer                                                                                       | packages/core/src/core/scene/kitOps.ts:195 (registerAdd)                                                                               |    12 |      0 |     5 | medium   |
| D26 | Replaying a peer rename can mutate a system layer                                                                                               | packages/core/src/core/scene/layerOps.ts:74 (registerLayerOps)                                                                         |    12 |      0 |     2 | low      |
| D27 | History maintenance can release IDs that live undo entries can still restore                                                                    | packages/core/src/core/scene/historyFacade.ts:94 (stillNamed)                                                                          |    12 |      0 |     1 | medium   |
| D28 | Replaying a peer removal can strand newly added children                                                                                        | packages/core/src/core/scene/kitOps.ts:250 (registerRemove)                                                                            |    12 |      0 |     4 | high     |
| D29 | Undo history silently loses inline node functions when the saved head omits the node                                                            | packages/core/src/core/scene/kitOps.ts:215 (registerAdd)                                                                               |    13 |      0 |     1 | medium   |
| D30 | A retained journal can apply new edits after its session turns read-only                                                                        | packages/core/src/core/scene/editingSession.ts:96 (actingHistory)                                                                      |    14 |      0 |     1 | medium   |
| D31 | Document pose derivation can still read a preview from its own node                                                                             | packages/core/src/core/scene/effectivePose.ts:325 (shownIn)                                                                            |    14 |      0 |     1 | medium   |
| D32 | history.apply can leave a committed edit behind when its enclosing scene batch throws                                                           | packages/core/src/core/scene/historyFacade.ts:60 (applyEdit)                                                                           |    14 |      0 |     1 | medium   |
| D33 | Replaying a node add can put the node on a layer below its parent's layer                                                                       | packages/core/src/core/scene/kitOps.ts:199 (registerAdd)                                                                               |    15 |      0 |     1 | medium   |
| D34 | Replaying a user-layer removal can delete a system layer                                                                                        | packages/core/src/core/scene/layerOps.ts:69 (registerLayerOps)                                                                         |    15 |      0 |     1 | low      |
| D35 | Derived poses can retain the node's old layer after relayering                                                                                  | packages/core/src/core/scene/effectivePose.ts:128 (derivedPoseIn)                                                                      |    16 |      0 |     1 | medium   |
| D36 | Best-effort restore notifies scene subscribers for a rejected snapshot                                                                          | packages/core/src/core/scene/historyFacade.ts:155 (restoreHistory)                                                                     |    16 |      0 |     1 | low      |
| D37 | Recording already-applied ops inside a batch silently drops entry options                                                                       | packages/core/src/core/scene/historyFacade.ts:187 (history.recordEntry)                                                                |    16 |      0 |     1 | low      |
