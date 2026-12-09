# core.canvas.reach: saturation

Repeated blind reviews of the area `core.canvas.reach` (10 files, 1159 lines) at the frozen commit
`09bf3ddf16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report core.canvas.reach` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources | Chao2     |         1 |        1 |        1.0 |      – |        – |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                                       | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Damage boxes use a fixed 1/16 scale, so fixed-pixel strokes on coarser tile levels leave stale ink in adjacent cached tiles after an edit        | packages/core/src/canvas/reach/tileDamage.ts:43 (createSceneTileSources)                    |     1 |     1 | low      |
| D2  | Visibility tree keeps each node's layer tag bit from boxing time, so reordering or inserting a scene layer culls on-screen nodes                 | packages/core/src/canvas/reach/sceneVisibility.ts:117 (SceneVisibility.tagOf)               |     – |     0 | –        |
| D3  | Tile damage for a node moved to another layer is reported only to its new layer, so the old layer's tiles keep showing it                        | packages/core/src/canvas/reach/tileDamage.ts:40 (damage callback in createSceneTileSources) |     – |     0 | –        |
| D4  | Tile damage misses regions where a container paints copies of a changed child                                                                    | packages/core/src/canvas/reach/reachTree.ts:83 (Tree.touched / report)                      |     – |     0 | –        |
| D5  | rec.joined and queue-depth handling can recompute a record twice, at its stale depth before its new children                                     | packages/core/src/canvas/reach/reachTree.ts:170 (Tree.apply)                                |     – |     0 | –        |
| D6  | WideChildren.meeting dedups by a per-container epoch stored on the record, so a reparented child can be skipped                                  | packages/core/src/canvas/reach/wideChildren.ts:68 (meeting / take)                          |     – |     0 | –        |
| D7  | A tile source's damage queue grows without bound for a layer that stops reading it                                                               | packages/core/src/canvas/reach/tileDamage.ts:44-47 (createSceneTileSources)                 |     – |     0 | –        |
| D8  | Wide-container childrenMeeting ignores the children argument it is given                                                                         | packages/core/src/canvas/reach/reachTree.ts:204 (Tree.childrenMeeting)                      |     – |     0 | –        |
| D9  | Asking a tile source for a layer's damage queue twice creates a second queue and orphans the first, which keeps collecting damage nothing drains | packages/core/src/canvas/reach/tileDamage.ts:42 (returned per-layer function)               |     – |     0 | –        |
