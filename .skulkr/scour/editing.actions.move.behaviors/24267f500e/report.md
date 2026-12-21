# editing.actions.move.behaviors: saturation

Repeated blind reviews of the area `editing.actions.move.behaviors` (8 files, 754 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report editing.actions.move.behaviors` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.48 |    $0.06 |     1.7 |
|   3 | codex  |        8 |   3 |       14 |   9 |   5 |       19.4 |    5.4 |    30.5% | $0.50 |    $0.08 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       13 |       16.2 |    3.2 |    19.8% |       – |
| all sources | Chao2     |        20 |       21 |        3.0 |   11.4 |    31.7% |       – |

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
| D9  | A zero clamped delta suppresses accepted layout drops                                                                                                          | packages/editing/src/actions/move/behaviors/layoutDrop.ts:66 (layoutDrop.onEnd)                          |     2 |     2 | medium   |
| D10 | A zero clamped delta skips an eligible pasteboard-to-page drop                                                                                                 | packages/editing/src/actions/move/behaviors/pageDrop.ts:44 (pageDrop.onEnd)                              |     2 |     2 | low      |
| D11 | A zero clamped delta suppresses pointer-driven reparenting                                                                                                     | packages/editing/src/actions/move/behaviors/reparentOnDrop.ts:35 (reparentOnDrop.onEnd)                  |     2 |     1 | low      |
| D12 | A later snap behavior can commit an earlier behavior's target before its own dwell elapses                                                                     | packages/editing/src/actions/move/behaviors/snapToContainer.ts:169 (released)                            |     2 |     2 | medium   |
| D13 | A snapped envelope with its own slot leaves its children in the old coordinate system                                                                          | packages/editing/src/actions/move/behaviors/snapToContainer.ts:197 (plantOps)                            |     2 |     2 | medium   |
| D14 | The clone preview ignores individual snap slots for secondary roots                                                                                            | packages/editing/src/actions/move/behaviors/snapToContainer.ts:145 (snapToContainer clone behavior)      |     2 |     1 | medium   |
| D15 | An oversized selection can jump when the drag starts                                                                                                           | packages/editing/src/actions/move/behaviors/clampMove.ts:15 (clampAxis)                                  |     2 |     2 | medium   |
| D16 | Clamping a mixed-layer selection treats different layer coordinates as one space                                                                               | packages/editing/src/actions/move/behaviors/clampMove.ts:55 (clampMove)                                  |     2 |     1 | medium   |
| D17 | Snap-back deletion measures the translated pose even when a behavior previews the node elsewhere                                                               | packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts:71 (snapBackOrDelete.onEnd)              |     2 |     1 | medium   |
| D18 | A throwing move start leaves its provisional press selection applied                                                                                           | packages/editing/src/actions/move/action.ts:49 (moveAction.start)                                        |     2 |     1 | low      |
| D19 | A move frame that fails before the layout pass can leave an earlier frame's drop armed                                                                         | packages/editing/src/actions/move/action.ts:64 (show)                                                    |     3 |     1 | medium   |
| D20 | Snap placement can override a clamp even when the clamp behavior runs last                                                                                     | packages/editing/src/actions/move/behaviors/clampMove.ts:65 (clampMove)                                  |     3 |     1 | medium   |
| D21 | A snapped destination removed before release remains eligible for placement                                                                                    | packages/editing/src/actions/move/behaviors/snapToContainer.ts:166 (released)                            |     3 |     1 | medium   |
