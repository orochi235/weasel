# core.core: saturation

Repeated blind reviews of the area `core.core` (28 files, 1821 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.28. `skulkr ledger report core.core` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        5 |   3 |        5 |   3 |   2 |        6.1 |    1.1 |    18.4% | $1.27 |    $0.29 |     2.6 |
|   3 | claude |        6 |   3 |        8 |   4 |   3 |        9.8 |    1.8 |    17.6% | $0.64 |    $0.26 |     2.1 |
|   4 | claude |        5 |   2 |       10 |   5 |   2 |       14.7 |    4.7 |    21.9% | $0.73 |    $0.28 |     2.4 |
|   5 | claude |        3 |   1 |       11 |   5 |   3 |       14.3 |    3.3 |    18.3% | $0.87 |    $0.34 |     2.9 |
|   6 | codex  |        1 |   1 |       12 |   6 |   3 |       17.0 |    5.0 |    22.7% | $0.22 |    $0.33 |     0.2 |
|   7 | claude |        5 |   1 |       13 |   6 |   2 |       20.7 |    7.7 |    20.0% | $1.35 |    $0.40 |     2.3 |
|   8 | codex  |        1 |   0 |       13 |   5 |   3 |       16.6 |    3.6 |    15.2% | $0.22 |    $0.42 |     0.1 |
|   9 | codex  |        1 |   1 |       14 |   6 |   3 |       19.3 |    5.3 |    18.4% | $0.15 |    $0.40 |     0.2 |
|  10 | codex  |        5 |   5 |       19 |  11 |   3 |       37.2 |   18.2 |    30.5% | $0.19 |    $0.31 |     0.8 |
|  11 | codex  |       19 |  16 |       35 |  24 |   6 |       78.6 |   43.6 |    43.1% | $0.63 |    $0.18 |     4.0 |
|  12 | codex  |       13 |   3 |       38 |  19 |  12 |       51.8 |   13.8 |    25.8% | $0.57 |    $0.18 |     3.1 |
|  13 | codex  |       14 |   2 |       40 |  18 |   8 |       58.7 |   18.7 |    20.9% | $0.56 |    $0.19 |     3.2 |
|  14 | codex  |       14 |   1 |       41 |  16 |   7 |       58.0 |   17.0 |    15.9% | $0.57 |    $0.20 |     3.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       28 |       40.1 |   12.1 |    14.3% |       – |
| all sources    | Chao2     |        14 |       41 |       14.0 |   46.4 |    53.1% |       – |
| codex × claude | Chapman   |         – |       41 |       87.4 |   46.4 |        – |       4 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                      | where                                                                                                           | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A failed cell load leaves nodes inserted earlier in the cell outside stream ownership, so they are never released and a retry skips them                                    | packages/core/src/core/stream/streamScene.ts:91                                                                 |     1 |     1 |      4 | medium   |
| D2  | Stylus hover remains active after the hovered target is replaced, because cleanup does not reset hovering state                                                             | packages/core/src/core/stylus/usePointerStylus.ts:62                                                            |     1 |     1 |      2 | low      |
| D3  | release throws on a streamed node covered by a lock after already forgetting the cell's ids, so those nodes stay in the scene permanently                                   | packages/core/src/core/stream/streamScene.ts:118 (release)                                                      |     2 |     0 |      1 | medium   |
| D4  | dropping one cell also removes streamed dependents and children that belong to cells still in view                                                                          | packages/core/src/core/stream/streamScene.ts:109 (release)                                                      |     2 |     0 |      3 | medium   |
| D5  | legalSelection caches one view per api rather than per (api, selectable), so a second selectable predicate gets the first one's view                                        | packages/core/src/core/selection/legalSelection.ts:28 (legalSelection)                                          |     2 |     0 |      2 | low      |
| D6  | A cell left and re-entered while its load is in flight is held empty and never reloaded                                                                                     | packages/core/src/core/stream/streamScene.ts:107 (streamScene, load)                                            |     3 |     0 |      3 | medium   |
| D7  | A new source gives a stream with no view, so nothing loads until the view moves                                                                                             | packages/core/src/core/stream/useSceneStream.ts:17 (useSceneStream)                                             |     3 |     0 |      3 | medium   |
| D8  | legalSelection's add/toggle/applyClick publish an illegal selection before settling it                                                                                      | packages/core/src/core/selection/legalSelection.ts:52 (legalSelection view add, toggle, applyClick)             |     3 |     4 |      1 | medium   |
| D9  | stableStringify writes undefined, functions and symbols inside an array as null, colliding with a real null                                                                 | packages/core/src/core/stableStringify.ts:25 (stableStringify, sorted array branch)                             |     4 |     0 |      1 | low      |
| D10 | stableStringify writes every Map and Set as {}, so two with different contents compare equal                                                                                | packages/core/src/core/stableStringify.ts:27 (stableStringify, sorted object branch)                            |     4 |     0 |      1 | low      |
| D11 | usePointerStylus attaches its listeners to window when given a null element instead of attaching none                                                                       | packages/core/src/core/stylus/usePointerStylus.ts:66 (usePointerStylus, per-commit effect)                      |     5 |     0 |      2 | low      |
| D12 | stableStringify writes an array hole as null, colliding with an explicit null element                                                                                       | packages/core/src/core/stableStringify.ts:29 (stableStringify)                                                  |     6 |     1 |      0 | low      |
| D13 | A recorded sibling reorder on a streamed node does not adopt the node into ownership, so undo loses its target                                                              | packages/core/src/core/stream/streamScene.ts:91 (streamScene, edit pass)                                        |     7 |     1 |      1 | medium   |
| D14 | A recorded setLayer edit does not adopt the streamed node, so evicting its cell drops the edit, reloading it restores the old layer, and its history entry loses its target | packages/core/src/core/stream/streamScene.ts:88 (streamScene, edit pass)                                        |     9 |     1 |      0 | medium   |
| D15 | Evicting the destination group after an undone reparent of a streamed node leaves redo unable to restore the move                                                           | packages/core/src/core/stream/streamScene.ts:83                                                                 |    10 |     3 |      0 | medium   |
| D16 | A recorded sibling reorder on streamed nodes is not adopted, so evicting and reloading the cell restores the source order and loses the edit                                | packages/core/src/core/stream/streamScene.ts:87                                                                 |    10 |     1 |      0 | medium   |
| D17 | legalSelection and readOnlySelection copy methods of a caller-supplied SelectionApi onto the wrapper, so methods that use this get the wrong receiver and can throw         | packages/core/src/core/selection/legalSelection.ts:56, packages/core/src/core/selection/readOnlySelection.ts:25 |    10 |     3 |      0 | medium   |
| D18 | stableStringify writes an array hole as null, so a sparse array and one with an explicit null compare equal                                                                 | packages/core/src/core/stableStringify.ts:29                                                                    |    10 |     1 |      0 | low      |
| D19 | A paired history that decodes to null makes restorePairedHistory throw an incidental TypeError instead of a documented restore status or HistoryRestoreError                | packages/core/src/core/persistence/sceneDocument.ts:133 (restorePairedHistory)                                  |    10 |     4 |      0 | low      |
| D20 | Batch dispatch can omit a history label required by the adapter                                                                                                             | packages/core/src/core/adapters/types.ts:148 (AreaSelectAdapter.applyOps)                                       |    11 |     3 |      0 | low      |
| D21 | A reloaded cell can lose its group when the neighboring cell is evicted                                                                                                     | packages/core/src/core/stream/streamScene.ts:116 (streamScene)                                                  |    11 |     4 |      0 | medium   |
| D22 | Redo can lose the streamed parent of a recorded insertion                                                                                                                   | packages/core/src/core/stream/streamScene.ts:102 (streamScene)                                                  |    11 |     4 |      0 | medium   |
| D23 | Stream subscribers miss changes to the streamed node count after an edit                                                                                                    | packages/core/src/core/stream/streamScene.ts:94 (streamScene)                                                   |    11 |     3 |      0 | medium   |
| D24 | Reloading a cell duplicates edited nodes whose IDs the scene generated                                                                                                      | packages/core/src/core/stream/streamScene.ts:116 (streamScene)                                                  |    11 |     1 |      0 | medium   |
| D25 | Zooming out can enqueue hundreds of thousands of individual cell loads                                                                                                      | packages/core/src/core/stream/streamScene.ts:72 (streamScene)                                                   |    11 |     1 |      0 | medium   |
| D26 | A queued mouse sample can publish after switching to stylus-only mode                                                                                                       | packages/core/src/core/stylus/usePointerStylus.ts:110 (listen)                                                  |    11 |     4 |      0 | low      |
| D27 | A second pointer leaving clears hover while the first pointer stays                                                                                                         | packages/core/src/core/stylus/usePointerStylus.ts:120 (listen)                                                  |    11 |     4 |      0 | medium   |
| D28 | Multi-selection bounds include members the view does not draw                                                                                                               | packages/core/src/core/selection/chromeState.ts:123 (buildChromeState.unionBounds)                              |    11 |     1 |      0 | medium   |
| D29 | Equivalent document content can lose its undo history after JSON key normalization                                                                                          | packages/core/src/core/persistence/sceneDocument.ts:71 (sceneFingerprint)                                       |    11 |     2 |      0 | medium   |
| D30 | Distinct cycle targets compare equal in stableStringify                                                                                                                     | packages/core/src/core/stableStringify.ts:25 (stableStringify)                                                  |    11 |     3 |      0 | low      |
| D31 | Maps and sets from another window lose their contents in stableStringify                                                                                                    | packages/core/src/core/stableStringify.ts:34 (stableStringify)                                                  |    11 |     2 |      0 | low      |
| D32 | Shape kind filtering disagrees with its mapped type on accepted fields                                                                                                      | packages/core/src/core/shapeKinds.ts:66 (shapeKindsWhere)                                                       |    11 |     1 |      0 | low      |
| D33 | A cell with children before parents fails every time it is loaded                                                                                                           | packages/core/src/core/stream/streamScene.ts:119 (streamScene)                                                  |    11 |     1 |      0 | medium   |
| D34 | An edit rolled back by a later pass can permanently adopt streamed nodes                                                                                                    | packages/core/src/core/stream/streamScene.ts:102 (streamScene)                                                  |    11 |     4 |      0 | medium   |
| D35 | A scene change subscriber can edit a newly streamed node before adoption can see it                                                                                         | packages/core/src/core/stream/streamScene.ts:119 (streamScene)                                                  |    11 |     3 |      0 | medium   |
| D36 | Legality cleanup in applyClick resets the selection anchor during a range selection                                                                                         | packages/core/src/core/selection/legalSelection.ts:68 (legalSelection.applyClick)                               |    12 |     2 |      0 | medium   |
| D37 | A child cell can wait indefinitely after its parent cell finishes loading                                                                                                   | packages/core/src/core/stream/streamScene.ts:119 (streamScene)                                                  |    12 |     1 |      0 | medium   |
| D38 | The documented applyOps fallback passes arguments in the wrong positions                                                                                                    | packages/core/src/core/applyOps.ts:10 (applyOpsTo)                                                              |    12 |     2 |      0 | low      |
| D39 | The fallback viewer selection returns a new empty snapshot on every read instead of a stable one                                                                            | packages/core/src/core/selection/viewerSelection.ts:30 (NOTHING)                                                |    13 |     1 |      0 | low      |
| D40 | Disposing a hook stream before its effect runs still starts the stream                                                                                                      | packages/core/src/core/stream/useSceneStream.ts:64 (StreamHandle.dispose)                                       |    13 |     1 |      0 | low      |
| D41 | Snapshot round trips turn bigint typed arrays into plain records                                                                                                            | packages/core/src/core/persistence/codec.ts:62 (snapshotReplacer)                                               |    14 |     1 |      0 | low      |
