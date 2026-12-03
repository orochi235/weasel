# core.core.ops: saturation

Repeated blind reviews of the area `core.core.ops` (24 files, 1512 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.19, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.85. `skulkr scour report core.core.ops` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.2 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.35 |    $0.38 |     3.3 |
|   3 | claude |        4 |   4 |        8 |   8 |   0 |       26.7 |   18.7 |    87.5% | $1.13 |    $0.33 |     3.3 |
|   4 | claude |        4 |   2 |       10 |   8 |   2 |       22.0 |   12.0 |    57.1% | $1.08 |    $0.37 |     3.6 |
|   5 | claude |        3 |   1 |       11 |   7 |   4 |       15.9 |    4.9 |    36.3% | $0.99 |    $0.43 |     2.9 |
|   6 | claude |        1 |   0 |       11 |   7 |   3 |       17.8 |    6.8 |    37.3% | $1.12 |    $0.53 |     3.3 |
|   7 | claude |        5 |   1 |       12 |   6 |   3 |       17.1 |    5.1 |    23.4% | $1.38 |    $0.60 |     3.9 |
|   8 | claude |        4 |   0 |       12 |   6 |   2 |       19.9 |    7.9 |    21.1% | $1.51 |    $0.73 |     4.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         7 |       10 |       13.4 |    3.4 |    14.3% |       – |
| all sources    | Chao2     |         8 |       12 |       19.9 |    7.9 |    21.1% |       – |
| codex × claude | Chapman   |         – |       12 |       32.0 |   20.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                               | where                                                                                                                                                                                                   | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Comma-joined, unescaped node-ID coalescing keys let arrangements of different node sets coalesce into one undo step                                  | packages/core/src/core/ops/arrange.ts:44                                                                                                                                                                |     1 |     1 |      0 | low      |
| D2  | Multi-parent order write partially applies: earlier parents stay reordered when a later parent's adapter write throws, with no preflight or rollback | packages/core/src/core/ops/reorder/setChildOrder.ts:38                                                                                                                                                  |     1 |     1 |      0 | medium   |
| D3  | A delete op whose node was already removed by an earlier op's cascade in the same batch throws, and its undo would re-insert a stale copy            | packages/core/src/core/ops/delete.ts:117 (createDeleteOp apply)                                                                                                                                         |     2 |     0 |      5 | medium   |
| D4  | When the adapter has no getNode, ops disagree on whether a node already holds `to`                                                                   | packages/core/src/core/ops/nodeFlags.ts:29 (flagOp apply)                                                                                                                                               |     2 |     0 |      4 | low      |
| D5  | Value ops check 'already holds' against the live node but invert to the stated `from`, so undo writes back a stale `from`                            | packages/core/src/core/ops/setPose.ts:46 (createSetPoseOp invert); also setData.ts:33, setText.ts:37, setPath.ts:59, setLayer.ts:35, nodeFlags.ts:32, setDependsOn.ts:38, setLayout.ts:47, select.ts:38 |     3 |     0 |      1 | medium   |
| D6  | Reparent never reports a no-op, so reparenting a node to where it already sits records an empty undo entry                                           | packages/core/src/core/ops/reparent.ts:85 (createReparentOp apply)                                                                                                                                      |     3 |     0 |      2 | low      |
| D7  | An arrange op restored through its registered factory loses the scene's pose writer and writes through adapter.setPose instead                       | packages/core/src/core/ops/arrange.ts:62 (registerKitOpFactory 'arrange')                                                                                                                               |     3 |     0 |      4 | medium   |
| D8  | Delete's subtree walk duplicates children and orders them first when the adapter's nodes carry no `parent`                                           | packages/core/src/core/ops/delete.ts:78 (captureCascade)                                                                                                                                                |     3 |     0 |      1 | low      |
| D9  | setPose's no-op fallback compares poses shallowly, so a nested pose such as kernel3d's Pose3 is never seen as unchanged                              | packages/core/src/core/ops/setPose.ts:36 (createSetPoseOp apply / poseShallowEqual)                                                                                                                     |     4 |     0 |      3 | low      |
| D10 | setPath compares params shallowly, so a parametric shape whose params hold an array or object never reports a no-op                                  | packages/core/src/core/ops/setPath.ts:62 (fieldsEqual → shallowEqual)                                                                                                                                   |     4 |     0 |      2 | low      |
| D11 | A setLayout op that names its layout by registry key never reports a no-op, so re-picking the current layout pushes an empty undo entry              | packages/core/src/core/ops/setLayout.ts:41 (createSetLayoutOp apply)                                                                                                                                    |     5 |     0 |      1 | low      |
| D12 | writtenBy drops the pose or data a batch writes to a node that the same batch also inserts                                                           | packages/core/src/core/ops/writtenBy.ts:22 (writtenBy, current/write)                                                                                                                                   |     7 |     0 |      1 | low      |
