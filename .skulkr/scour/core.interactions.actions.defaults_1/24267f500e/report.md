# core.interactions.actions.defaults_1: saturation

Repeated blind reviews of the area `core.interactions.actions.defaults_1` (10 files, 695 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr scour report core.interactions.actions.defaults_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.46 |    $0.08 |     1.6 |
|   3 | codex  |        4 |   2 |       10 |   8 |   2 |       20.7 |   10.7 |    53.3% | $0.45 |    $0.11 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        9 |       15.1 |    6.1 |    40.5% |       – |
| all sources | Chao2     |         4 |       11 |        3.0 |   15.2 |    60.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                 | where                                                                                          | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Wheel scrolling in a rotated container converts world deltas to local using basis lengths and loses orientation, so it yields to viewport pan when the container could scroll in the wheel's direction | packages/core/src/interactions/actions/defaults/containerScroll.ts:216                         |     – |     0 | medium   |
| D2  | Wheel hit-testing uses a scrollable container's committed pose and ignores pose overrides, so during a preview the wheel targets the container's old location                                          | packages/core/src/interactions/actions/defaults/containerScroll.ts (scrollablesAt)             |     1 |     1 | low      |
| D3  | An overlapping scroll container can suppress scrolling on the topmost hit branch                                                                                                                       | packages/core/src/interactions/actions/defaults/containerScroll.ts:107 (scrollablesAt)         |     2 |     2 | medium   |
| D4  | Context menu preflight can reject a menu that becomes available when right-click selects its target                                                                                                    | packages/core/src/interactions/actions/defaults/contextMenu.ts:123 (contextMenuAction.enabled) |     2 |     1 | medium   |
| D5  | Keyboard context menu preflight omits the world anchor used to open the menu                                                                                                                           | packages/core/src/interactions/actions/defaults/contextMenu.ts:123 (contextMenuAction.enabled) |     2 |     1 | medium   |
| D6  | Right-clicking a child of a selected group drops the rest of the selection                                                                                                                             | packages/core/src/interactions/actions/defaults/contextMenu.ts:47 (menuHitFor)                 |     2 |     1 | medium   |
| D7  | Segment reach also changes the radius reserved for anchors                                                                                                                                             | packages/core/src/interactions/actions/defaults/segmentUnder.ts:23 (segmentUnder)              |     2 |     2 | medium   |
| D8  | Sliced pieces carry geometry metadata from the uncut path                                                                                                                                              | packages/core/src/interactions/actions/defaults/sliceOps.ts:103 (computeSliceOps)              |     2 |     1 | medium   |
| D9  | A slice can insert pieces above an unrelated sibling when deleting a dependent                                                                                                                         | packages/core/src/interactions/actions/defaults/sliceOps.ts:105 (computeSliceOps)              |     2 |     1 | medium   |
| D10 | Slicing a source path can delete a dependent that the slice did not touch                                                                                                                              | packages/core/src/interactions/actions/defaults/sliceOps.ts:96 (computeSliceOps)               |     3 |     1 | medium   |
| D11 | Copying a mixed-layer group into a higher layer can fail on its children                                                                                                                               | packages/core/src/interactions/actions/defaults/copySubtree.ts:29 (copySubtree)                |     3 |     1 | medium   |
