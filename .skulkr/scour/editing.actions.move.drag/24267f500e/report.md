# editing.actions.move.drag: saturation

Repeated blind reviews of the area `editing.actions.move.drag` (10 files, 823 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.4%). `skulkr scour report editing.actions.move.drag` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| claude      | Chao2     |        16 |        8 |        8.6 |    0.6 |     9.3% |       – |
| all sources | Chao2     |        18 |       10 |        1.0 |    2.5 |    18.4% |       – |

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
