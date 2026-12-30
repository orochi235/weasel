# core.core.scene.nodes: saturation

Repeated blind reviews of the area `core.core.scene.nodes` (17 files, 1500 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr ledger report core.core.scene.nodes` rewrites this file from the ledger.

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
|  12 | codex  |        6 |   6 |       23 |  12 |   5 |       36.2 |   13.2 |    25.4% | $0.56 |    $0.27 |     2.9 |
|  13 | codex  |       10 |   6 |       29 |  14 |   9 |       39.1 |   10.1 |    23.4% | $0.58 |    $0.24 |     3.1 |
|  14 | codex  |        7 |   0 |       29 |  11 |   8 |       36.0 |    7.0 |    16.2% | $0.53 |    $0.25 |     2.8 |
|  15 | codex  |        8 |   3 |       32 |  13 |   9 |       40.8 |    8.8 |    17.1% | $0.57 |    $0.25 |     2.9 |
|  16 | codex  |       10 |   4 |       36 |  15 |  10 |       46.5 |   10.5 |    17.4% | $0.60 |    $0.24 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       19 |       25.5 |    6.5 |    17.2% |       – |
| all sources    | Chao2     |        17 |       36 |       16.0 |   62.0 |    63.3% |       – |
| claude × codex | Chapman   |         – |       36 |       98.0 |   62.0 |        – |       1 |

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
| D18 | Untracked deletions retain every retired node ID while history is live, so the set keeps growing                                                                                          | packages/core/src/core/scene/nodeLineage.ts:162 (unrecorded)                            |    12 |      0 |     2 | low      |
| D19 | History replay changes an unregistered envelope into a coordinate frame                                                                                                                   | packages/core/src/core/scene/nodeFnFields.ts:154 (restoreFn)                            |    12 |      0 |     5 | medium   |
| D20 | Layout growth moves the fallback pose of an envelope the layout omitted from its result                                                                                                   | packages/core/src/core/scene/layoutPass.ts:187 (heldOmitted)                            |    12 |      0 |     5 | medium   |
| D21 | Nested picking composes poses through envelopes when given the documented adapter shape                                                                                                   | packages/core/src/core/scene/nestedHit.ts:85 (createNestedHitTester)                    |    12 |      0 |     5 | medium   |
| D22 | Retargeting a container reinterprets its children's stored coordinates                                                                                                                    | packages/core/src/core/scene/nodeStore.ts:186 (retarget)                                |    12 |      0 |     1 | medium   |
| D23 | Nested content picking intercepts clicks on annotation layers                                                                                                                             | packages/core/src/core/scene/nestedHit.ts:157 (hitLeaf)                                 |    12 |      0 |     4 | medium   |
| D24 | Nested picking returns a group that sits on a hidden layer                                                                                                                                | packages/core/src/core/scene/nestedHit.ts:133 (pickable)                                |    13 |      0 |     2 | medium   |
| D25 | Nested picking misses visible strokes on derived paths                                                                                                                                    | packages/core/src/core/scene/nestedHit.ts:150 (hits)                                    |    13 |      0 |     1 | medium   |
| D26 | Repeated peer undo retains every incarnation of a locally recorded node, so lineage state keeps growing                                                                                   | packages/core/src/core/scene/nodeLineage.ts:189 (returned)                              |    13 |      0 |     2 | medium   |
| D27 | A peer deletion of a reused id erases the original node's undo lineage                                                                                                                    | packages/core/src/core/scene/nodeLineage.ts:107 (note)                                  |    13 |      0 |     3 | medium   |
| D28 | Nested picking can select content through an ancestor's clip, where it is clipped away                                                                                                    | packages/core/src/core/scene/nestedHit.ts:163 (hitLeaf)                                 |    13 |      0 |     2 | medium   |
| D29 | Layout arrival reads stale derived poses after departure moves their inputs                                                                                                               | packages/core/src/core/scene/layoutPass.ts:259 (runLayoutPass)                          |    13 |      0 |     2 | medium   |
| D30 | Bulk shown-node lookup leaks overrides into document reads                                                                                                                                | packages/core/src/core/scene/nodeAsShown.ts:178 (nodesAsShown)                          |    15 |      0 |     1 | low      |
| D31 | Removing a layer can fail only when wrapped in a batch                                                                                                                                    | packages/core/src/core/scene/layerStack.ts:187 (removeLayer)                            |    15 |      0 |     1 | medium   |
| D32 | Changing a node's layer can leave its old painter cached                                                                                                                                  | packages/core/src/core/scene/nodeStore.ts:198 (fieldWritten)                            |    15 |      0 |     1 | medium   |
| D33 | A grandchild flag edit can leave a derivation of its containing group stale                                                                                                               | packages/core/src/core/scene/nodeStore.ts:113 (createDropWalk)                          |    16 |      0 |     1 | medium   |
| D34 | Layer metadata exposes mutable parallax values held by the scene and history                                                                                                              | packages/core/src/core/scene/layerTypes.ts:11 (LayerRecordBase)                         |    16 |      0 |     1 | low      |
| D35 | Nested picking tests rotated rectangles against an unrotated box                                                                                                                          | packages/core/src/core/scene/nestedHit.ts:153 (hits)                                    |    16 |      0 |     1 | medium   |
| D36 | Nested picking misses drawn child copies                                                                                                                                                  | packages/core/src/core/scene/nestedHit.ts:156 (hitLeaf)                                 |    16 |      0 |     1 | medium   |
