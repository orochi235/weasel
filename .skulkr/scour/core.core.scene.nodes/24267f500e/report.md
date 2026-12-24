# core.core.scene.nodes: saturation

Repeated blind reviews of the area `core.core.scene.nodes` (15 files, 1500 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D6 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report core.core.scene.nodes` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.70 |    $0.35 |     1.2 |
|   2 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.59 |    $0.64 |     1.5 |
|   3 | claude |        3 |   1 |        3 |   1 |   1 |        3.0 |    0.0 |     8.3% | $0.67 |    $0.65 |     3.9 |
|   4 | claude |        3 |   1 |        4 |   1 |   1 |        4.0 |    0.0 |     6.7% | $0.98 |    $0.73 |     2.7 |
|   5 | claude |        2 |   1 |        5 |   1 |   2 |        5.2 |    0.2 |     4.2% | $0.89 |    $0.76 |     3.0 |
|   6 | codex  |        1 |   0 |        5 |   0 |   3 |        5.0 |    0.0 |     0.0% | $0.22 |    $0.81 |     0.2 |
|   7 | codex  |        3 |   3 |        8 |   3 |   3 |        9.3 |    1.3 |    14.1% | $0.17 |    $0.53 |     0.2 |
|   8 | codex  |        5 |   3 |       11 |   4 |   5 |       12.4 |    1.4 |    14.0% | $0.32 |    $0.41 |     1.1 |
|   9 | codex  |        5 |   2 |       13 |   5 |   4 |       15.8 |    2.8 |    16.0% | $0.34 |    $0.38 |     1.3 |
|  10 | codex  |        7 |   3 |       16 |   6 |   5 |       19.2 |    3.2 |    15.3% | $0.45 |    $0.33 |     2.0 |
|  11 | codex  |        5 |   1 |       17 |   6 |   5 |       20.3 |    3.3 |    13.5% | $0.38 |    $0.34 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       12 |       19.2 |    7.2 |    20.6% |       – |
| all sources    | Chao2     |        12 |       17 |       11.0 |   24.0 |    58.5% |       – |
| claude × codex | Chapman   |         – |       17 |       41.0 |   24.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                    | where                                                                                   | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A `dependsOn: 'children'` container that holds a derived node does not refit when that node's source moves                                                                                | packages/core/src/core/scene/nodeStore.ts:104 (invalidateDependents)                    |     1 |      3 |     0 | medium   |
| D2  | createNestedHitTester picks hidden and locked nodes                                                                                                                                       | packages/core/src/core/scene/nestedHit.ts:68 (hitLeaf)                                  |     1 |      4 |     0 | medium   |
| D3  | Replaying a persisted `kit:remove` restores a layout that is not registered as an object with no methods                                                                                  | packages/core/src/core/scene/nodeStore.ts:238 (restoreNodeFunctions)                    |     3 |      2 |     0 | low      |
| D4  | createNestedHitTester's outermost pick returns a page or the page run instead of a pickable node                                                                                          | packages/core/src/core/scene/nestedHit.ts:83 (pickOutermost / pickBest)                 |     4 |      2 |     0 | medium   |
| D5  | createNestedHitTester's outermost pick can climb to a locked ancestor and return it as the pick                                                                                           | packages/core/src/core/scene/nestedHit.ts:83 (pickOutermost), :88 (pickBest)            |     5 |      1 |     1 | medium   |
| D6  | Nested picking (outermost pick and alt-click step-in) can return an ancestor container marked `pickable: false`                                                                           | packages/core/src/core/scene/nestedHit.ts:80 (ancestorChain / pickOutermost / pickBest) |     7 |      0 |     5 | medium   |
| D7  | Changing a node's `locked` flag does not invalidate dependents, so derived geometry that reads the dependency's `node.locked` stays stale                                                 | packages/core/src/core/scene/nodeFlags.ts:49                                            |     7 |      0 |     3 | medium   |
| D8  | Dependency invalidation clears only the stored dependent's memo, not the memo on its shown copy, so a dependent with a data preview keeps geometry based on a dependency's old visibility | packages/core/src/core/scene/nodeStore.ts:112 (invalidateDependents)                    |     7 |      0 |     1 | low      |
| D9  | Nested hit testing loses inherited flags (hidden/locked) for adapters that store hierarchy separately from the nodes                                                                      | packages/core/src/core/scene/nestedHit.ts:57 (gatesNow)                                 |     8 |      0 |     2 | medium   |
| D10 | A derivation that reads its own node's hidden flag keeps its pre-edit result after the flag changes                                                                                       | packages/core/src/core/scene/nodeFlags.ts:49 (createNodeFlags)                          |     8 |      0 |     1 | low      |
| D11 | Replaying permanent removals retains every removed node ID, so the set grows without bound                                                                                                | packages/core/src/core/scene/nodeLineage.ts:96 (createPeerTakes)                        |     8 |      0 |     4 | medium   |
| D12 | Resizing a turned (rotated) layout container moves children that the layout omitted from its result                                                                                       | packages/core/src/core/scene/layoutPass.ts:246 (apply)                                  |     9 |      0 |     1 | medium   |
| D13 | Nested picking ignores visibility and locks set on scene layers, so nodes on a hidden or locked layer can be picked                                                                       | packages/core/src/core/scene/nestedHit.ts:57 (gatesNow)                                 |     9 |      0 |     3 | medium   |
| D14 | Nested picking hits children that are not drawn because their group's paint replaces them                                                                                                 | packages/core/src/core/scene/nestedHit.ts:75 (hitLeaf)                                  |    10 |      0 |     2 | medium   |
| D15 | Saving while a reused ID is vacant merges two different nodes' undo identities                                                                                                            | packages/core/src/core/scene/nodeLineage.ts:127 (adoption)                              |    10 |      0 |     1 | medium   |
| D16 | Layout pass reports a node as moved when a later turn puts it back where it was                                                                                                           | packages/core/src/core/scene/layoutPass.ts:201 (runLayoutPass write)                    |    10 |      0 |     1 | low      |
| D17 | Layout frame methods lose their receiver (`this`) when the scene normalizes them                                                                                                          | packages/core/src/core/scene/layoutPass.ts:78 (resolveLayoutFrame)                      |    11 |      0 |     1 | medium   |
