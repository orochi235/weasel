# core.core.scene.serialization: saturation

Repeated blind reviews of the area `core.core.scene.serialization` (13 files, 1219 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.21. `skulkr scour report core.core.scene.serialization` rewrites this file from the ledger.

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
|  11 | claude |        2 |   1 |        9 |   4 |   2 |       12.6 |    3.6 |    19.1% | $1.08 |    $1.10 |     5.4 |
|  12 | claude |        2 |   0 |        9 |   4 |   1 |       11.8 |    2.8 |    18.2% | $1.48 |    $1.26 |     3.8 |
|  13 | claude |        1 |   0 |        9 |   4 |   1 |       11.8 |    2.8 |    17.5% | $1.02 |    $1.38 |     2.9 |
|  14 | codex  |        3 |   1 |       10 |   5 |   1 |       14.6 |    4.6 |    21.1% | $0.02 |    $1.24 |     0.2 |
|  15 | codex  |        9 |   7 |       17 |  11 |   2 |       45.2 |   28.2 |    34.6% | $0.43 |    $0.76 |     2.5 |
|  16 | codex  |        9 |   2 |       19 |   7 |   8 |       21.9 |    2.9 |    15.6% | $0.43 |    $0.70 |     2.8 |
|  17 | codex  |        9 |   2 |       21 |   8 |   4 |       28.5 |    7.5 |    16.0% | $0.42 |    $0.65 |     2.8 |
|  18 | codex  |       10 |   3 |       24 |   9 |   4 |       33.6 |    9.6 |    15.3% | $0.43 |    $0.59 |     2.5 |
|  19 | codex  |        6 |   6 |       30 |  15 |   4 |       56.6 |   26.6 |    23.5% | $0.44 |    $0.49 |     2.0 |
|  20 | codex  |        3 |   1 |       31 |  14 |   6 |       46.5 |   15.5 |    20.6% | $0.43 |    $0.48 |     1.8 |
|  21 | codex  |        5 |   1 |       32 |  13 |   6 |       45.4 |   13.4 |    17.8% | $0.43 |    $0.48 |     2.0 |
|  22 | codex  |        5 |   0 |       32 |  12 |   5 |       45.7 |   13.7 |    15.4% | $0.47 |    $0.50 |     2.2 |
|  23 | codex  |        9 |   7 |       39 |  19 |   5 |       73.5 |   34.5 |    22.4% | $0.68 |    $0.42 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        8 |          – |      – |        – |       – |
| all sources    | Chao2     |        24 |       41 |       23.0 |  268.0 |    86.7% |       – |
| codex × claude | Chapman   |         – |       39 |      309.0 |  270.0 |        – |       0 |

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
| D12 | A node removed and re-added under the same id in one edit keeps the old node's previews and scroll offset                                                                                            | packages/core/src/core/scene/sessionHost.ts:76 (createSessionHost, forgetGone)         |    11 |     5 |      1 | medium   |
| D13 | Rolling back a failed removal restores the node but leaves it deselected in another editing session.                                                                                                 | packages/core/src/core/scene/sessionHost.ts:116                                        |    14 |     2 |      0 | medium   |
| D14 | Scrolled children keep a stale frame after an in-place pose preview edit                                                                                                                             | packages/core/src/core/scene/scrollOffsets.ts:88 (memoScroll)                          |    15 |     3 |      0 | medium   |
| D15 | Scroll offsets with coordinate getters lose their coordinates when stored                                                                                                                            | packages/core/src/core/scene/scrollOffsets.ts:62 (createScrollOffsets)                 |    15 |     3 |      0 | low      |
| D16 | Released editing sessions leave an unbounded weak-reference list                                                                                                                                     | packages/core/src/core/scene/sessionHost.ts:107 (createSessionHost.open)               |    15 |     4 |      0 | low      |
| D17 | Sparse snapshot lists pass shape checks and fail during construction                                                                                                                                 | packages/core/src/core/scene/snapshotShape.ts:41 (assertSnapshotShape)                 |    15 |     3 |      0 | low      |
| D18 | The view pose adapter drops prototype methods when scrolling is available                                                                                                                            | packages/core/src/core/scene/scrollOffsets.ts:125 (viewPoseAdapter)                    |    15 |     4 |      0 | medium   |
| D19 | Undoing an add can leave a live node with a missing dependency                                                                                                                                       | packages/core/src/core/scene/staleReplay.ts:81 (stale, kit:add)                        |    15 |     3 |      0 | medium   |
| D20 | Redo can apply a move whose undo was skipped                                                                                                                                                         | packages/core/src/core/scene/staleReplay.ts:139 (skips)                                |    15 |     3 |      0 | medium   |
| D21 | Snapshot validation rejects a usable infinite LOD threshold, preventing the saved scene from reopening.                                                                                              | packages/core/src/core/scene/snapshotShape.ts:142 (lodFault)                           |    16 |     1 |      0 | low      |
| D22 | Changing an ordinary group's child list fails to mark nodes that derive from the group as affected.                                                                                                  | packages/core/src/core/scene/sceneTouches.ts:164 (reached)                             |    16 |     1 |      0 | medium   |
| D23 | Reloading history can undo an add that was skipped on redo.                                                                                                                                          | packages/core/src/core/scene/staleReplay.ts:40 (createStaleReplay)                     |    17 |     2 |      0 | medium   |
| D24 | Undoing a recorded insertion can delete a replacement with the same ID.                                                                                                                              | packages/core/src/core/scene/staleReplay.ts:81 (stale)                                 |    17 |     2 |      0 | medium   |
| D25 | Renames and empty layer changes leave the render worker's layer stack stale.                                                                                                                         | packages/core/src/core/scene/sceneTouches.ts:107 (noteOp)                              |    18 |     1 |      0 | medium   |
| D26 | Traversing a touched dependency chain takes quadratic time.                                                                                                                                          | packages/core/src/core/scene/sceneTouches.ts:169 (reached)                             |    18 |     1 |      0 | medium   |
| D27 | Snapshot validation accepts a malformed pasteboard setting that silently changes page placement.                                                                                                     | packages/core/src/core/scene/snapshotShape.ts:100 (nodeShapeFault)                     |    18 |     1 |      0 | low      |
| D28 | Saving a supported infinite LOD threshold produces a file the loader refuses                                                                                                                         | packages/core/src/core/scene/serialization.ts:75 (serializeNode)                       |    19 |     1 |      0 | medium   |
| D29 | Undoing a field edit can overwrite a replacement node with the same id                                                                                                                               | packages/core/src/core/scene/staleReplay.ts:92 (stale)                                 |    19 |     5 |      0 | high     |
| D30 | Replacing a derive function leaves the node's old derived geometry cached                                                                                                                            | packages/core/src/core/scene/specShape.ts:52 (registerSpecShape, place)                |    19 |     4 |      0 | medium   |
| D31 | A scroll-capable view drops the adapter's existing child-frame transform                                                                                                                             | packages/core/src/core/scene/scrollOffsets.ts:135 (viewPoseAdapter)                    |    19 |     3 |      0 | medium   |
| D32 | A scrolled class adapter loses methods still promised by its return type                                                                                                                             | packages/core/src/core/scene/scrollOffsets.ts:125 (viewPoseAdapter)                    |    19 |     3 |      0 | medium   |
| D33 | Replaying a recorded layer rename can rename an unrelated replacement layer                                                                                                                          | packages/core/src/core/scene/staleReplay.ts:78 (stale)                                 |    19 |     2 |      0 | medium   |
| D34 | Undoing a move can reparent a replacement node that has the same ID as the node originally moved                                                                                                     | packages/core/src/core/scene/staleReplay.ts:63 (stale)                                 |    20 |     1 |      0 | medium   |
| D35 | The exported snapshot guard isSerializedScene accepts objects missing the layer stack                                                                                                                | packages/core/src/core/scene/serialization.ts:30 (isSerializedScene)                   |    21 |     1 |      0 | low      |
| D36 | Replaying an old sibling reorder can reparent a node                                                                                                                                                 | packages/core/src/core/scene/staleReplay.ts:69 (misfit)                                |    23 |     1 |      0 | medium   |
| D37 | Skipping a missing pose derivation while loading shifts an envelope's children                                                                                                                       | packages/core/src/core/scene/serialization.ts:156 (specsFromSerialized)                |    23 |     1 |      0 | high     |
| D38 | A child edit fails to mark derivations that read the child through its parent as affected                                                                                                            | packages/core/src/core/scene/sceneTouches.ts:173 (reached)                             |    23 |     1 |      0 | medium   |
| D39 | A scroll composition method is called without its receiver, so an adapter method that uses `this` breaks                                                                                             | packages/core/src/core/scene/scrollOffsets.ts:119 (scrolledFrames)                     |    23 |     1 |      0 | medium   |
| D40 | Undoing a layer addition can remove a different layer that reused its ID                                                                                                                             | packages/core/src/core/scene/staleReplay.ts:95 (misfit)                                |    23 |     1 |      0 | medium   |
| D41 | An edit made by a document subscriber can record another session's selection                                                                                                                         | packages/core/src/core/scene/sessionHost.ts:98 (actingAs)                              |    23 |     1 |      0 | medium   |
| D42 | A parallax anchor the scene accepts can produce a snapshot that the shape check refuses to load                                                                                                      | packages/core/src/core/scene/snapshotShape.ts:82 (isXY)                                |    23 |     1 |      0 | medium   |
