# core.canvas.deps_1: saturation

Repeated blind reviews of the area `core.canvas.deps_1` (14 files, 889 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.16. `skulkr scour report core.canvas.deps_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        3 |   3 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.26 |    $0.12 |     0.2 |
|   3 | codex  |        4 |   2 |        6 |   4 |   2 |        8.7 |    2.7 |    33.3% | $0.48 |    $0.16 |     1.7 |
|   4 | codex  |        5 |   3 |        9 |   7 |   0 |       24.8 |   15.8 |    48.5% | $0.44 |    $0.15 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        8 |       18.0 |   10.0 |    41.7% |       – |
| all sources | Chao2     |         5 |       10 |        4.0 |   22.4 |    53.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                       | where                                                                         | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Deleting an entered group after it was reparented enters its former parent, because the stale [X,A] fallback chain is never refreshed on reparent                                            | packages/core/src/canvas/deps/enteredGroup.ts:47                              |     – |     0 | medium   |
| D2  | Marquee selects a node whose overlap with the marquee lies entirely outside the node's clip, since the clip is tested against each rectangle separately                                      | packages/core/src/canvas/deps/hitTestArea.ts:150 (regionPickQuery)            |     1 |     1 | medium   |
| D3  | After the canvas switches from path A to path B during an anchor marquee, the old drag's moves or cancel overwrite B's anchor selection using A's geometry or original indices               | packages/core/src/canvas/deps/editAnchors.ts:115                              |     2 |     1 | medium   |
| D4  | leaveAll() returns without clearing the retained chain when every entered group is absent from the scene, so undoing the delete re-enters the group                                          | packages/core/src/canvas/deps/enteredGroup.ts:80 (leaveAll)                   |     2 |     3 | medium   |
| D5  | Marquee selects an object whose portion inside the marquee is entirely hidden by an ancestor clip, because the clip is tested against the object bounds and the marquee bounds independently | packages/core/src/canvas/deps/hitTestArea.ts:150 (clipAdmits)                 |     2 |     3 | medium   |
| D6  | The committed editable-path accessor reads transient pose overrides instead of the committed pose                                                                                            | packages/core/src/canvas/deps/editAnchors.ts:162 (editablePathIn)             |     3 |     1 | medium   |
| D7  | A marquee misses visible text overflow in a clipping group                                                                                                                                   | packages/core/src/canvas/deps/hitTestArea.ts:159 (regionPickQuery.clipAdmits) |     3 |     1 | medium   |
| D8  | A canceled anchor marquee can reappear after reselecting the path                                                                                                                            | packages/core/src/canvas/deps/editAnchors.ts:132 (setMarquee)                 |     4 |     1 | medium   |
| D9  | A marquee can select a text node by its blank space while missing all of the node's lines                                                                                                    | packages/core/src/canvas/deps/hitTestArea.ts:169 (regionPickQuery)            |     4 |     1 | medium   |
| D10 | The insert factory map accepts a factory for the wrong custom kind                                                                                                                           | packages/core/src/canvas/deps/insertFactories.ts:49 (InsertNodeFactories)     |     4 |     1 | low      |
