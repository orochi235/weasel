# editing.actions.move.drag: saturation

Repeated blind reviews of the area `editing.actions.move.drag` (11 files, 823 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report editing.actions.move.drag` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |        3 |   3 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $0.51 |    $0.13 |     2.1 |
|   3 | codex  |        5 |   4 |        9 |   8 |   1 |       18.3 |    9.3 |    71.1% | $0.47 |    $0.12 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        7 |       10.8 |    3.8 |    56.3% |       – |
| all sources | Chao2     |        20 |       17 |        3.0 |   11.9 |    34.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                                                                                                           | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Layout drop candidate traversal ignores the active view's layer filter, so a container on an unpainted layer can win the drop                            | packages/editing/src/actions/move/layout/container.ts:87                                                                                                        |     1 |     1 | medium   |
| D2  | Selection midpoint (min + max) / 2 overflows to Infinity for large finite endpoints, so the drop misses the containing layout                            | packages/editing/src/actions/move/layout/dragged.ts:80                                                                                                          |     1 |     1 | low      |
| D3  | Riders of a reparented envelope root get only a translation, so a drop into a rotated parent leaves them unrotated                                       | packages/editing/src/actions/move/commit/reparent.ts:105 (landedCascadeOps)                                                                                     |     – |     0 | medium   |
| D4  | landedDescendantOps measures a caught root's landing from its shown pose, so its descendants land off by the catch offset                                | packages/editing/src/actions/move/landedDescendants.ts:30 (landedDescendantOps)                                                                                 |     – |     0 | medium   |
| D5  | Reparenting several roots above a sibling stacks them in reverse, while appending stacks them in order                                                   | packages/editing/src/actions/move/commit/reparent.ts:62 (landAbove), :174 (reparentOps); packages/editing/src/actions/move/commit/pageDrop.ts:156 (pageDropOps) |     – |     0 | low      |
| D6  | A refused container on another plane is outlined at its own-plane bounds, not where the edited plane shows it                                            | packages/editing/src/actions/move/layout/container.ts:121 (pickContainer, `bounds: worldAabb`); packages/editing/src/actions/move/refusal.ts:26 (worldBoundsOf) |     – |     0 | low      |
| D7  | snapToContainer previews a secondary root's descendants at the primary root's offset, not at that root's own slot                                        | packages/editing/src/actions/move/frame.ts:62 (nextFrame); packages/editing/src/actions/move/behaviors/snapToContainer.ts:83 (snapped)                          |     – |     0 | low      |
| D8  | landedDescendantOps passes a stored-frame delta to carriedDescendants, which translates world poses, so descendants land in the wrong frame              | packages/editing/src/actions/move/landedDescendants.ts:34 (landedDescendantOps)                                                                                 |     – |     0 | medium   |
| D9  | Innermost layout-drop target breaks same-depth ties by tree index, not paint order, so a container on a lower layer can win over the one drawn above it. | packages/editing/src/actions/move/layout/container.ts:62 (chooseContainer, innermost branch)                                                                    |     – |     0 | low      |
| D10 | A root that a drop reparents skips its data-held geometry op, though the translate commit writes one                                                     | packages/editing/src/actions/move/commit/reparent.ts:175 (reparentOps)                                                                                          |     – |     0 | medium   |
| D11 | Drop placement starts from a different pose than the drag preview                                                                                        | packages/editing/src/actions/move/delta.ts:137 (draggedWorldPose)                                                                                               |     2 |     2 | medium   |
| D12 | Same-layer reparent converts a higher-layer descendant into the wrong plane                                                                              | packages/editing/src/actions/move/commit/reparent.ts:202 (reparentOps)                                                                                          |     2 |     1 | medium   |
| D13 | A layout drop loses an envelope member's caught glide offset                                                                                             | packages/editing/src/actions/move/landedDescendants.ts:57 (landedDescendantOps)                                                                                 |     2 |     1 | low      |
| D14 | A cross-layer drop displaces children carried by a moving frame                                                                                          | packages/editing/src/actions/move/commit/reparent.ts:120 (landedCascadeOps)                                                                                     |     3 |     1 | medium   |
| D15 | A partial reparent asks permission for roots that already have a destination                                                                             | packages/editing/src/actions/move/commit/reparent.ts:49 (resolveDrop)                                                                                           |     3 |     1 | medium   |
| D16 | Unframed descendants on other layers move by the edited plane's raw delta instead of one converted to their own plane                                    | packages/editing/src/actions/move/delta.ts:106 (planeDelta)                                                                                                     |     3 |     1 | medium   |
| D17 | Envelope descendants jump when a layout drop changes their storage frame                                                                                 | packages/editing/src/actions/move/landedDescendants.ts:55 (landedDescendantOps)                                                                                 |     3 |     1 | medium   |
