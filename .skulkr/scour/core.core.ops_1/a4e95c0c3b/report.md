# core.core.ops_1: saturation

Repeated blind reviews of the area `core.core.ops_1` (12 files, 1079 lines) at the frozen commit
`a4e95c0c3b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D25 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.44. `skulkr ledger report core.core.ops_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.45 |    $0.09 |     2.3 |
|   2 | codex  |        7 |   3 |        8 |   4 |   4 |        9.0 |    1.0 |    11.1% | $0.44 |    $0.11 |     2.8 |
|   3 | codex  |        5 |   0 |        8 |   3 |   1 |        9.0 |    1.0 |    13.2% | $0.44 |    $0.16 |     2.2 |
|   4 | codex  |        5 |   0 |        8 |   1 |   3 |        8.1 |    0.1 |     1.5% | $0.37 |    $0.21 |     2.1 |
|   5 | codex  |        8 |   2 |       10 |   2 |   3 |       10.5 |    0.5 |     3.8% | $0.50 |    $0.22 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        17 |       28 |       51.1 |   23.1 |    20.8% |       – |
| claude      | Chao2     |         7 |        4 |        4.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        24 |       32 |        5.0 |   27.0 |    18.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                             | where                                                                                  | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Comma-joined, unescaped node-ID coalescing keys let arrangements of different node sets coalesce into one undo step                                | packages/core/src/core/ops/arrange.ts:44                                               |     – |     0 | low      |
| D2  | A delete op whose node was already removed by an earlier op's cascade in the same batch throws, and its undo would re-insert a stale copy          | packages/core/src/core/ops/delete.ts:117 (createDeleteOp apply)                        |     – |     0 | medium   |
| D3  | When the adapter has no getNode, ops disagree on whether a node already holds `to`                                                                 | packages/core/src/core/ops/nodeFlags.ts:29 (flagOp apply)                              |     – |     0 | low      |
| D4  | An arrange op restored through its registered factory loses the scene's pose writer and writes through adapter.setPose instead                     | packages/core/src/core/ops/arrange.ts:62 (registerKitOpFactory 'arrange')              |     – |     0 | medium   |
| D5  | Delete's subtree walk duplicates children and orders them first when the adapter's nodes carry no `parent`                                         | packages/core/src/core/ops/delete.ts:78 (captureCascade)                               |     – |     0 | low      |
| D6  | A reorder spanning multiple parents that throws on a later parent's write leaves the earlier parents reordered, with no rollback and no undo entry | packages/core/src/core/ops/reorder/index.ts:85 (createPartitionedReorderOp)            |     – |     0 | medium   |
| D7  | An arrange op whose later placement is refused leaves the earlier placements applied                                                               | packages/core/src/core/ops/arrange.ts:50 (createArrangeOp)                             |     – |     0 | medium   |
| D8  | Redoing a move-to-index op keeps the undo order captured on an earlier apply, so a later undo restores an obsolete child order                     | packages/core/src/core/ops/reorder/index.ts:181 (createMoveToIndexOp)                  |     – |     0 | medium   |
| D9  | Deleting a nested node that carries no stored parent loses its parent slot, so undo does not restore it to its original position                   | packages/core/src/core/ops/delete.ts:134 (createDeleteOp)                              |     – |     0 | medium   |
| D10 | Undoing a delete can restore only part of the deleted cascade                                                                                      | packages/core/src/core/ops/create.ts:50 (createInsertOp)                               |     – |     0 | medium   |
| D11 | Undoing an arrangement restores the requested baseline pose rather than the newer pose the arrangement actually overwrote                          | packages/core/src/core/ops/arrange.ts:56 (createArrangeOp)                             |     – |     0 | medium   |
| D12 | Rolling back a cascade insertion can delete a node the insertion skipped                                                                           | packages/core/src/core/ops/create.ts:56 (createInsertOp)                               |     – |     0 | medium   |
| D13 | Undoing a delete while its delete animation is running leaves the deletion scheduled                                                               | packages/core/src/core/ops/create.ts:53 (createInsertOp)                               |     – |     0 | medium   |
| D14 | A value write that was a no-op can, when its mixed batch is undone, undo someone else's edit                                                       | packages/core/src/core/ops/alreadyHolds.ts:47 (priorFor)                               |     1 |     1 | medium   |
| D15 | The canBringForward/canSendBackward button predicates disagree with the layer-aware reorder ops                                                    | packages/core/src/core/ops/reorder/algorithms.ts:76 (canBringForward, canSendBackward) |     – |     0 | low      |
| D16 | Undoing a reorder throws after an unrelated sibling has been removed                                                                               | packages/core/src/core/ops/reorder/index.ts:129 (createPartitionedReorderOp.invert)    |     – |     0 | medium   |
| D17 | A cascaded insert reports a change when every node it would insert is already present                                                              | packages/core/src/core/ops/create.ts:51 (createInsertOp)                               |     – |     0 | medium   |
| D18 | Undoing a delete can restore a cascaded dependent on the wrong side of a surviving sibling                                                         | packages/core/src/core/ops/delete.ts:102 (captureCascade)                              |     – |     0 | medium   |
| D19 | An arrangement that changes nothing still reports a change and creates an undo entry                                                               | packages/core/src/core/ops/arrange.ts:62 (createArrangeOp)                             |     – |     0 | low      |
| D20 | A failed undo of a directional reorder can leave the child order changed because its rollback is wrong                                             | packages/core/src/core/ops/reorder/index.ts:133 (createPartitionedReorderOp)           |     – |     0 | medium   |
| D21 | A failed undo of a move-to-index op can leave the child order changed because its rollback is wrong                                                | packages/core/src/core/ops/reorder/index.ts:213 (createMoveToIndexOp)                  |     – |     0 | medium   |
| D22 | Undoing a fresh insert cascades and removes dependents that existed before the insert                                                              | packages/core/src/core/ops/create.ts:61 (createInsertOp)                               |     – |     0 | medium   |
| D23 | Deleting a group and then one of its children in the same batch can break undo on adapters that remove only the subtree                            | packages/core/src/core/ops/delete.ts:138 (createDeleteOp)                              |     – |     0 | medium   |
| D24 | An insert inverse can delete a root the insert skipped                                                                                             | packages/core/src/core/ops/create.ts:104 (createInsertOp)                              |     1 |     2 | medium   |
| D25 | A delete inverse can restore its root on the wrong side of a surviving sibling                                                                     | packages/core/src/core/ops/delete.ts:81 (createDeleteOp)                               |     1 |     5 | medium   |
| D26 | Rebuilding a reorder drops the order its apply wrote                                                                                               | packages/core/src/core/ops/reorder/index.ts:149 (createReorderOp)                      |     1 |     5 | medium   |
| D27 | Arrangement rollback rereads the pose after overwriting it, so it does not restore the original pose                                               | packages/core/src/core/ops/arrange.ts:64 (createArrangeOp)                             |     1 |     5 | medium   |
| D28 | A locked dependent prevents rollback of a failed cascade insert                                                                                    | packages/core/src/core/ops/cascade.ts:141 (removeKeeping)                              |     1 |     4 | medium   |
| D29 | Undo of a partial cascade insert can leave an inserted dependent behind                                                                            | packages/core/src/core/ops/create.ts:111 (createInsertOp)                              |     2 |     3 | medium   |
| D30 | Undo can remove a kept dependent before discovering it cannot restore its parent                                                                   | packages/core/src/core/ops/cascade.ts:145 (removeKeeping)                              |     2 |     2 | medium   |
| D31 | Undo of a fresh insert clears view state on a dependent it promises to keep                                                                        | packages/core/src/core/ops/cascade.ts:141 (removeKeeping)                              |     2 |     2 | medium   |
| D32 | A move-to-index apply that is a no-op keeps the undo order from a previous application, so undoing it undoes that earlier application              | packages/core/src/core/ops/reorder/index.ts:190 (createMoveToIndexOp)                  |     5 |     1 | medium   |
| D33 | Serialized delete history loses registered node behaviors from its undo snapshot                                                                   | packages/core/src/core/ops/delete.ts:74 (createDeleteOp)                               |     5 |     1 | medium   |
