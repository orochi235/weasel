# editing.actions.move.commit: saturation

Repeated blind reviews of the area `editing.actions.move.commit` (7 files, 935 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report editing.actions.move.commit` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| claude      | Chao2     |        16 |        7 |       14.0 |    7.0 |    73.4% |       – |
| all sources | Chao2     |        18 |        9 |        1.0 |   13.2 |    78.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                            | where                                                                                                                                                                                    | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A drop that resizes a node without moving or rotating it skips the geometry projection, so the data geometry stays at the old size                                                | packages/editing/src/actions/move/commit/geometryData.ts:9                                                                                                                               |     1 |     1 | medium   |
| D2  | Swap dwell timer callback arms the captured target ID without rechecking that the node still exists or is eligible, previewing an absent target                                   | packages/editing/src/actions/move/behaviors/swapOnDrop.ts:133                                                                                                                            |     – |     0 | low      |
| D3  | A layout exit that lands a child back in the page it already belongs to appends it, losing its paint/stack order                                                                  | packages/editing/src/actions/move/commit/layoutRelease.ts:152 (layoutReleaseOps, exit reparent)                                                                                          |     – |     0 | low      |
| D4  | A layout drop's undo returns the dragged node to the strategy's originPose, not its stored pose                                                                                   | packages/editing/src/actions/move/commit/layoutDrop.ts:25 (layoutDropOps / rebaseOpToLocal); packages/editing/src/actions/move/commit/layoutRelease.ts:36 (releaseFrom / rebaseReleased) |     – |     0 | medium   |
| D5  | Swap's armed bounds are in the target's plane but are tested against, and drawn with, the edited-plane pointer                                                                    | packages/editing/src/actions/move/behaviors/swapOnDrop.ts:83 (arm), :128 (onMove inside(s.armed.bounds, point))                                                                          |     – |     0 | low      |
| D6  | A layout drop throws when the destination, a dragged node or a reflowed sibling is removed between the last move and the release                                                  | packages/editing/src/actions/move/commit/layoutDrop.ts:44, :49, :70                                                                                                                      |     – |     0 | low      |
| D7  | A cross-layer layout drop records the dragged node's undo pose in the destination's plane instead of the node's own plane, so undo restores it wrongly.                           | packages/editing/src/actions/move/commit/layoutDrop.ts:27 (layoutDropOps rebaseOpToLocal)                                                                                                |     – |     0 | low      |
| D8  | pageDropOps computes a landing index against a cached child list that still holds a root an earlier op moved out, so the index is wrong                                           | packages/editing/src/actions/move/commit/pageDrop.ts:131 (pageDropOps, childrenOf cache)                                                                                                 |     – |     0 | low      |
| D9  | A root reparented by a layout drop or snap slot carries its envelope descendants by a stored-pose delta that mixes the old and new parent frames, so they land in the wrong place | packages/editing/src/actions/move/commit/layoutDrop.ts:44 (layoutDropOps), packages/editing/src/actions/move/behaviors/snapToContainer.ts:197 (plantOps, slotted loop)                   |     – |     0 | medium   |
