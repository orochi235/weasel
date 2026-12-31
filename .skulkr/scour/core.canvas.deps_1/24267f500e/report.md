# core.canvas.deps_1: saturation

Repeated blind reviews of the area `core.canvas.deps_1` (14 files, 889 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.26. `skulkr ledger report core.canvas.deps_1` rewrites this file from the ledger.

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
|   5 | codex  |        5 |   5 |       14 |  12 |   0 |       66.8 |   52.8 |    63.8% | $0.62 |    $0.14 |     2.9 |
|   6 | codex  |        8 |   6 |       20 |  16 |   2 |       73.3 |   53.3 |    58.6% | $0.48 |    $0.12 |     2.4 |
|   7 | codex  |        4 |   1 |       21 |  16 |   1 |       72.4 |   51.4 |    52.2% | $0.44 |    $0.14 |     2.3 |
|   8 | codex  |        5 |   1 |       22 |  15 |   3 |       54.8 |   32.8 |    40.5% | $0.46 |    $0.15 |     2.2 |
|   9 | codex  |        7 |   3 |       25 |  17 |   2 |       89.2 |   64.2 |    39.3% | $0.47 |    $0.15 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       36.0 |   20.0 |    31.3% |       – |
| all sources | Chao2     |        10 |       26 |        9.0 |   72.9 |    40.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                       | where                                                                              | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Deleting an entered group after it was reparented enters its former parent, because the stale [X,A] fallback chain is never refreshed on reparent                                            | packages/core/src/canvas/deps/enteredGroup.ts:47                                   |     – |     0 | medium   |
| D2  | Marquee selects a node whose overlap with the marquee lies entirely outside the node's clip, since the clip is tested against each rectangle separately                                      | packages/core/src/canvas/deps/hitTestArea.ts:150 (regionPickQuery)                 |     1 |     1 | medium   |
| D3  | After the canvas switches from path A to path B during an anchor marquee, the old drag's moves or cancel overwrite B's anchor selection using A's geometry or original indices               | packages/core/src/canvas/deps/editAnchors.ts:115                                   |     2 |     1 | medium   |
| D4  | leaveAll() returns without clearing the retained chain when every entered group is absent from the scene, so undoing the delete re-enters the group                                          | packages/core/src/canvas/deps/enteredGroup.ts:80 (leaveAll)                        |     2 |     3 | medium   |
| D5  | Marquee selects an object whose portion inside the marquee is entirely hidden by an ancestor clip, because the clip is tested against the object bounds and the marquee bounds independently | packages/core/src/canvas/deps/hitTestArea.ts:150 (clipAdmits)                      |     2 |     3 | medium   |
| D6  | The committed editable-path accessor reads transient pose overrides instead of the committed pose                                                                                            | packages/core/src/canvas/deps/editAnchors.ts:162 (editablePathIn)                  |     3 |     1 | medium   |
| D7  | A marquee misses visible text overflow in a clipping group                                                                                                                                   | packages/core/src/canvas/deps/hitTestArea.ts:159 (regionPickQuery.clipAdmits)      |     3 |     1 | medium   |
| D8  | A canceled anchor marquee can reappear after reselecting the path                                                                                                                            | packages/core/src/canvas/deps/editAnchors.ts:132 (setMarquee)                      |     4 |     1 | medium   |
| D9  | A marquee can select a text node by its blank space while missing all of the node's lines                                                                                                    | packages/core/src/canvas/deps/hitTestArea.ts:169 (regionPickQuery)                 |     4 |     1 | medium   |
| D10 | The insert factory map accepts a factory for the wrong custom kind                                                                                                                           | packages/core/src/canvas/deps/insertFactories.ts:49 (InsertNodeFactories)          |     4 |     1 | low      |
| D11 | Path edits report success when the adapter refuses their batch                                                                                                                               | packages/core/src/canvas/deps/editAnchors.ts:261 (pathAccess.applyEdit)            |     5 |     5 | medium   |
| D12 | Lasso selection can hit content entirely outside its container clip                                                                                                                          | packages/core/src/canvas/deps/hitTestArea.ts:172 (regionPickQuery.clipAdmits)      |     5 |     4 | medium   |
| D13 | A marquee over a gap in a dashed stroke selects the node                                                                                                                                     | packages/core/src/canvas/deps/hitTestArea.ts:187 (regionPickQuery.hits)            |     5 |     1 | medium   |
| D14 | One filled part makes hollow parts of a derived path lasso-selectable by their interiors                                                                                                     | packages/core/src/canvas/deps/hitTestArea.ts:186 (regionPickQuery.hits)            |     5 |     1 | medium   |
| D15 | Opening a path through a React state-backed host can lose its initial anchor selection                                                                                                       | packages/core/src/canvas/deps/editAnchors.ts:97 (useEditAnchorsDepSource.ownsEdit) |     5 |     1 | medium   |
| D16 | An abandoned entered-group store stays subscribed to its scene                                                                                                                               | packages/core/src/canvas/deps/enteredGroup.ts:72 (createEnteredGroup)              |     6 |     3 | medium   |
| D17 | A marquee can select an angled path through ink that is completely clipped away                                                                                                              | packages/core/src/canvas/deps/hitTestArea.ts:175 (regionPickQuery)                 |     6 |     2 | medium   |
| D18 | Anchor clicks use the surface zoom instead of the view's own zoom inside an independently zoomed view                                                                                        | packages/core/src/canvas/deps/editAnchors.ts:164 (anchorUnder)                     |     6 |     1 | medium   |
| D19 | A path edit that cannot be stored can still commit edits to other nodes                                                                                                                      | packages/core/src/canvas/deps/editAnchors.ts:216 (frameOps)                        |     6 |     2 | medium   |
| D20 | The eyedropper samples the surface instead of the view when a CanvasView casts the click                                                                                                     | packages/core/src/canvas/deps/colorAt.ts:54 (useColorAtDepSource)                  |     6 |     1 | medium   |
| D21 | Group factories accept commit options and a rejection result that Group ignores                                                                                                              | packages/core/src/canvas/deps/insertFactories.ts:46 (InsertNodeFactories)          |     6 |     1 | low      |
| D22 | A retained color sampler reopens a disposed renderer with stale settings                                                                                                                     | packages/core/src/canvas/deps/colorAt.ts:54 (useColorAtDepSource)                  |     7 |     3 | medium   |
| D23 | The eyedropper drops the canvas's configured image minification                                                                                                                              | packages/core/src/canvas/deps/colorAt.ts:37 (useColorAtDepSource)                  |     8 |     1 | medium   |
| D24 | Rotated derived outlines can be rejected by a marquee or lasso because their unrotated bounds are used as the extent                                                                         | packages/core/src/canvas/deps/hitTestArea.ts:159 (regionPickQuery.extentOf)        |     9 |     1 | medium   |
| D25 | Chrome rule lookup omits the built-in rules that the canvas applies                                                                                                                          | packages/core/src/canvas/deps/chromeRules.ts:41 (useChromeRulesDep)                |     9 |     1 | low      |
| D26 | A held edit dep can resolve another path's selected mark against the original path                                                                                                           | packages/core/src/canvas/deps/editAnchors.ts:137 (selectedMark)                    |     9 |     1 | low      |
