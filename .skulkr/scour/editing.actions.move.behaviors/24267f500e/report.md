# editing.actions.move.behaviors: saturation

Repeated blind reviews of the area `editing.actions.move.behaviors` (8 files, 754 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report editing.actions.move.behaviors` rewrites this file from the ledger.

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
| codex       | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |        16 |        7 |        8.4 |    1.4 |    16.9% |       – |
| all sources | Chao2     |        18 |        8 |        1.0 |    2.8 |    21.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                                                                    | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Move commit passes a rejected non-finite release pointer to drop behaviors while the delta comes from the last valid frame                                     | packages/editing/src/actions/move/action.ts:84 (commitMove)                                              |     1 |     1 | low      |
| D2  | A move answered by a non-translating behavior (swap, delete, layout placement) is still recorded as a translate by the drag delta for "transform again"        | packages/editing/src/actions/move/action.ts:80 (moveAction invoker onEnd)                                |     – |     0 | medium   |
| D3  | A page that refuses a drop with a reason gives no feedback during the drag; the release is refused silently                                                    | packages/editing/src/actions/move/behaviors/pageDrop.ts:17 (pageDrop)                                    |     – |     0 | medium   |
| D4  | A release frame that throws skips every behavior's onEnd and onCancel, so dwell timers outlive the gesture and refresh republishes the dropped preview hold    | packages/editing/src/actions/move/action.ts:82 (moveAction onEnd), :58 (refresh)                         |     – |     0 | low      |
| D5  | snapToContainer reparents the node into a container on a higher layer without moving it onto that container, so the scene throws.                              | packages/editing/src/actions/move/behaviors/snapToContainer.ts:178 (plantOps, `reparent`)                |     – |     0 | medium   |
| D6  | The move's refresh stays wired after the gesture ends, so a dwell timer that outlives onEnd repaints a closed drag on the normal path, not only after a throw. | packages/editing/src/actions/move/action.ts:57 (start, `session.gestureCtx.refresh`)                     |     – |     0 | low      |
| D7  | snapBackOrDelete records a flat index across all nodes as each root's sibling index, so snap-back or delete reinserts roots at the wrong position              | packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts:62 (onStart), consumed at :87-93 (onEnd) |     – |     0 | low      |
| D8  | clampMove does not clamp an Alt-drag clone, so the clone can be placed outside the clamp bounds.                                                               | packages/editing/src/actions/move/behaviors/clampMove.ts:43 (clampMove)                                  |     – |     0 | low      |
