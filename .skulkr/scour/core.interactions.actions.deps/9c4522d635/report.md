# core.interactions.actions.deps: saturation

Repeated blind reviews of the area `core.interactions.actions.deps` (27 files, 1944 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.66). The next defect should cost about $0.16. `skulkr scour report core.interactions.actions.deps` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.21 |    $0.19 |     0.1 |
|   3 | codex  |        4 |   4 |        6 |   6 |   0 |       16.0 |   10.0 |    83.3% | $0.38 |    $0.13 |     1.6 |
|   4 | codex  |        4 |   2 |        8 |   6 |   2 |       14.8 |    6.8 |    49.1% | $0.36 |    $0.14 |     1.5 |
|   5 | codex  |        4 |   1 |        9 |   4 |   5 |       10.3 |    1.3 |    17.6% | $0.32 |    $0.16 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        7 |        7.3 |    0.3 |     4.8% |       – |
| all sources | Chao2     |         5 |        9 |        5.0 |    1.3 |    17.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                        | where                                                                                  | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | finiteThroughout recurses without end on a cyclic custom pose, so a move or rotate preview overflows the stack                                | packages/core/src/interactions/actions/finiteFrame.ts:9 (finiteThroughout)             |     1 |     1 | medium   |
| D2  | Unit-frame lookup includes hidden nodes and layers, so a hidden overlapping frame can set the units or magnification used for visible content | packages/core/src/interactions/actions/magnification.ts:54                             |     2 |     1 | medium   |
| D3  | Moving an implicit anchor can reopen its closed curve                                                                                         | packages/core/src/interactions/actions/edit-anchors/geometry.ts:120 (translateAnchor)  |     3 |     2 | medium   |
| D4  | Moving a group between pages bypasses admission for its nested followers                                                                      | packages/core/src/interactions/actions/admitsChild.ts:33 (followerPages)               |     3 |     2 | medium   |
| D5  | Batched moves add a parent and child translation together, so the child moves twice                                                           | packages/core/src/interactions/actions/moveNodes.ts:127 (moveEachOps)                  |     3 |     2 | medium   |
| D6  | Admission can throw when the destination was removed                                                                                          | packages/core/src/interactions/actions/admitsChild.ts:50 (childVerdict)                |     3 |     2 | medium   |
| D7  | Anchor enumeration turns an encoded closing edge into a phantom handle                                                                        | packages/core/src/interactions/actions/edit-anchors/geometry.ts:101 (foldClosingCurve) |     4 |     2 | medium   |
| D8  | Unit-frame lookup throws on an unplaced node with a null pose                                                                                 | packages/core/src/interactions/actions/magnification.ts:58 (createUnitFrameLookup)     |     4 |     1 | low      |
| D9  | Built-in insert extras accept malformed geometry through the custom-kind branch                                                               | packages/core/src/interactions/actions/insertDeps.ts:24 (InsertExtras)                 |     5 |     1 | low      |
