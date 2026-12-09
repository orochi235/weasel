# core.core: saturation

Repeated blind reviews of the area `core.core` (28 files, 1821 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.4%). The next defect should cost about $1.14. `skulkr scour report core.core` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        5 |       12.5 |    7.5 |    85.7% |       – |
| claude         | Chao2     |         5 |       12 |       15.3 |    3.3 |    16.0% |       – |
| all sources    | Chao2     |         9 |       14 |        9.0 |    5.3 |    18.4% |       – |
| codex × claude | Chapman   |         – |       14 |       18.5 |    4.5 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                      | where                                                                                               | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A failed cell load leaves nodes inserted earlier in the cell outside stream ownership, so they are never released and a retry skips them                                    | packages/core/src/core/stream/streamScene.ts:91                                                     |     1 |     1 |      4 | medium   |
| D2  | Stylus hover remains active after the hovered target is replaced, because cleanup does not reset hovering state                                                             | packages/core/src/core/stylus/usePointerStylus.ts:62                                                |     1 |     1 |      2 | low      |
| D3  | release throws on a streamed node covered by a lock after already forgetting the cell's ids, so those nodes stay in the scene permanently                                   | packages/core/src/core/stream/streamScene.ts:118 (release)                                          |     2 |     0 |      1 | medium   |
| D4  | dropping one cell also removes streamed dependents and children that belong to cells still in view                                                                          | packages/core/src/core/stream/streamScene.ts:109 (release)                                          |     2 |     0 |      3 | medium   |
| D5  | legalSelection caches one view per api rather than per (api, selectable), so a second selectable predicate gets the first one's view                                        | packages/core/src/core/selection/legalSelection.ts:28 (legalSelection)                              |     2 |     0 |      2 | low      |
| D6  | A cell left and re-entered while its load is in flight is held empty and never reloaded                                                                                     | packages/core/src/core/stream/streamScene.ts:107 (streamScene, load)                                |     3 |     0 |      3 | medium   |
| D7  | A new source gives a stream with no view, so nothing loads until the view moves                                                                                             | packages/core/src/core/stream/useSceneStream.ts:17 (useSceneStream)                                 |     3 |     0 |      3 | medium   |
| D8  | legalSelection's add/toggle/applyClick publish an illegal selection before settling it                                                                                      | packages/core/src/core/selection/legalSelection.ts:52 (legalSelection view add, toggle, applyClick) |     3 |     0 |      1 | low      |
| D9  | stableStringify writes undefined, functions and symbols inside an array as null, colliding with a real null                                                                 | packages/core/src/core/stableStringify.ts:25 (stableStringify, sorted array branch)                 |     4 |     0 |      1 | low      |
| D10 | stableStringify writes every Map and Set as {}, so two with different contents compare equal                                                                                | packages/core/src/core/stableStringify.ts:27 (stableStringify, sorted object branch)                |     4 |     0 |      1 | low      |
| D11 | usePointerStylus attaches its listeners to window when given a null element instead of attaching none                                                                       | packages/core/src/core/stylus/usePointerStylus.ts:66 (usePointerStylus, per-commit effect)          |     5 |     0 |      2 | low      |
| D12 | stableStringify writes an array hole as null, colliding with an explicit null element                                                                                       | packages/core/src/core/stableStringify.ts:29 (stableStringify)                                      |     6 |     1 |      0 | low      |
| D13 | A recorded sibling reorder on a streamed node does not adopt the node into ownership, so undo loses its target                                                              | packages/core/src/core/stream/streamScene.ts:91 (streamScene, edit pass)                            |     7 |     1 |      1 | medium   |
| D14 | A recorded setLayer edit does not adopt the streamed node, so evicting its cell drops the edit, reloading it restores the old layer, and its history entry loses its target | packages/core/src/core/stream/streamScene.ts:88 (streamScene, edit pass)                            |     9 |     1 |      0 | medium   |
