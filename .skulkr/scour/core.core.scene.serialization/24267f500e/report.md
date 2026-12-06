# core.core.scene.part3_2: saturation

Repeated blind reviews of the area `core.core.scene.part3_2` (12 files, 1219 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.74, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $2.33. `skulkr scour report core.core.scene.part3_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.21 |        – |     0.1 |
|   2 | claude |        3 |   3 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $1.28 |    $0.50 |     2.0 |
|   3 | claude |        3 |   2 |        5 |   4 |   1 |        7.0 |    2.0 |    53.3% | $1.08 |    $0.51 |     2.9 |
|   4 | claude |        1 |   0 |        5 |   4 |   0 |        9.5 |    4.5 |    46.8% | $1.23 |    $0.76 |     3.2 |
|   5 | claude |        2 |   0 |        5 |   3 |   1 |        6.2 |    1.2 |    28.6% | $1.01 |    $0.96 |     2.7 |
|   6 | claude |        4 |   2 |        7 |   4 |   1 |        9.5 |    2.5 |    28.0% | $0.66 |    $0.78 |     1.8 |
|   7 | claude |        2 |   1 |        8 |   5 |   1 |       12.3 |    4.3 |    31.3% | $1.10 |    $0.82 |     3.2 |
|   8 | codex  |        0 |   0 |        8 |   5 |   1 |       12.4 |    4.4 |    31.5% | $0.22 |    $0.85 |     0.1 |
|   9 | claude |        2 |   1 |        9 |   5 |   2 |       14.6 |    5.6 |    26.7% | $1.10 |    $0.88 |     2.6 |
|  10 | claude |        1 |   0 |        9 |   4 |   3 |       11.4 |    2.4 |    19.0% | $0.93 |    $0.98 |     3.7 |
|  11 | claude |        2 |   1 |       10 |   5 |   2 |       15.7 |    5.7 |    23.1% | $1.08 |    $0.99 |     5.4 |
|  12 | claude |        2 |   0 |       10 |   5 |   1 |       14.6 |    4.6 |    21.9% | $1.48 |    $1.14 |     3.8 |
|  13 | claude |        1 |   0 |       10 |   5 |   1 |       14.6 |    4.6 |    21.0% | $1.02 |    $1.24 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        0 |          – |      – |        – |       – |
| claude         | Chao2     |         5 |        4 |        4.4 |    0.4 |    20.0% |       – |
| all sources    | Chao2     |        14 |       12 |       13.0 |    9.8 |    27.4% |       – |
| codex × claude | Chapman   |         – |       10 |       10.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                               | where                                                                                  | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Redo of a recorded removal deletes a source that gained an explicit dependent in an untracked edit, because the replay guard checks tree children but not dependents, leaving the dependent dangling | packages/core/src/core/scene/staleReplay.ts:75                                         |     – |     0 |      0 | medium   |
| D2  | The snapshot reader rejects a mark saved with a null pose, which a custom pose type permits and serializeNode writes                                                                                 | packages/core/src/core/scene/snapshotShape.ts:63                                       |     – |     0 |      0 | low      |
| D3  | noteOp reads a layer op's `id`, but layer ops carry `layer`, so every layer op resets the touched-ids journal                                                                                        | packages/core/src/core/scene/sceneTouches.ts:100 (noteOp, default branch)              |     2 |     0 |      2 | low      |
| D4  | toJSON writes `pickable: true`, which SerializedNode documents as omitted                                                                                                                            | packages/core/src/core/scene/statedFields.ts:28 (statedFields)                         |     2 |     0 |      3 | low      |
| D5  | assertSnapshotShape accepts snapshots with malformed layer fields                                                                                                                                    | packages/core/src/core/scene/snapshotShape.ts:40 (assertSnapshotShape)                 |     2 |     0 |      5 | low      |
| D6  | Stale replay of kit:moveLayer never checks the move against the children-above layer order                                                                                                           | packages/core/src/core/scene/staleReplay.ts:94-99 (stale, case 'kit:moveLayer')        |     3 |     0 |      3 | medium   |
| D7  | Undo of kit:remove checks layer order only between detached roots and their parents, not within the restored subtree                                                                                 | packages/core/src/core/scene/staleReplay.ts:65-70 (stale, case 'kit:remove', !forward) |     3 |     0 |      1 | low      |
| D8  | nodeShapeFault validates pageRun but not page, clip, units or lod, so snapshots with malformed values in those node fields pass the shape check                                                      | packages/core/src/core/scene/snapshotShape.ts:66 (nodeShapeFault)                      |     6 |     0 |      5 | medium   |
| D9  | A NaN scroll offset never compares equal, so every set emits a change and the offset never resets to unscrolled                                                                                      | packages/core/src/core/scene/scrollOffsets.ts:55 (createScrollOffsets.set)             |     6 |     0 |      1 | low      |
| D10 | Registry upgrades run in insertion order rather than key order, so merge order decides the upgrade sequence                                                                                          | packages/core/src/core/scene/serialization.ts:165 (upgradedSave)                       |     7 |     0 |      1 | low      |
| D11 | keepLegal after loadState shrinks an EditingSession's selection without notifying its subscribers                                                                                                    | packages/core/src/core/scene/sessionHost.ts:122 (keepLegal)                            |     9 |     0 |      1 | medium   |
| D12 | A node removed and re-added under the same id in one edit keeps the old node's previews and scroll offset                                                                                            | packages/core/src/core/scene/sessionHost.ts:76 (createSessionHost, forgetGone)         |    11 |     0 |      1 | low      |
