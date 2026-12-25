# core.canvas.reach: saturation

Repeated blind reviews of the area `core.canvas.reach` (12 files, 1159 lines) at the frozen commit
`09bf3ddf16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D13 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report core.canvas.reach` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.20 |    $0.05 |     0.3 |
|   3 | codex  |        7 |   3 |       12 |   9 |   3 |       21.0 |    9.0 |    45.0% | $0.35 |    $0.06 |     1.6 |
|   4 | codex  |        8 |   1 |       13 |   5 |   6 |       14.6 |    1.6 |    12.1% | $0.47 |    $0.10 |     2.3 |
|   5 | codex  |       11 |   4 |       17 |   8 |   3 |       25.5 |    8.5 |    19.8% | $0.55 |    $0.11 |     2.8 |
|   6 | codex  |        9 |   2 |       19 |   9 |   3 |       30.3 |   11.3 |    18.5% | $0.41 |    $0.12 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       18 |       26.5 |    8.5 |    16.0% |       – |
| all sources | Chao2     |         6 |       19 |        6.0 |   11.3 |    18.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                        | where                                                                                       | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Damage boxes use a fixed 1/16 scale, so fixed-pixel strokes on coarser tile levels leave stale ink in adjacent cached tiles after an edit                                                     | packages/core/src/canvas/reach/tileDamage.ts:43 (createSceneTileSources)                    |     1 |     1 | low      |
| D2  | Visibility tree keeps each node's layer tag bit from boxing time, so reordering or inserting a scene layer culls on-screen nodes                                                              | packages/core/src/canvas/reach/sceneVisibility.ts:117 (SceneVisibility.tagOf)               |     – |     0 | –        |
| D3  | Tile damage for a node moved to another layer is reported only to its new layer, so the old layer's tiles keep showing it                                                                     | packages/core/src/canvas/reach/tileDamage.ts:40 (damage callback in createSceneTileSources) |     – |     0 | –        |
| D4  | Tile damage misses regions where a container paints copies of a changed child                                                                                                                 | packages/core/src/canvas/reach/reachTree.ts:83 (Tree.touched / report)                      |     – |     0 | –        |
| D5  | rec.joined and queue-depth handling can recompute a record twice, at its stale depth before its new children                                                                                  | packages/core/src/canvas/reach/reachTree.ts:170 (Tree.apply)                                |     – |     0 | –        |
| D6  | WideChildren.meeting dedups by a per-container epoch stored on the record, so a reparented child can be skipped                                                                               | packages/core/src/canvas/reach/wideChildren.ts:68 (meeting / take)                          |     – |     0 | –        |
| D7  | A tile source's damage queue grows without bound for a layer that stops reading it                                                                                                            | packages/core/src/canvas/reach/tileDamage.ts:44-47 (createSceneTileSources)                 |     3 |     4 | low      |
| D8  | Wide-container childrenMeeting ignores the children argument it is given                                                                                                                      | packages/core/src/canvas/reach/reachTree.ts:204 (Tree.childrenMeeting)                      |     – |     0 | –        |
| D9  | Asking a tile source for a layer's damage queue twice creates a second queue and orphans the first, which keeps collecting damage nothing drains                                              | packages/core/src/canvas/reach/tileDamage.ts:42 (returned per-layer function)               |     – |     0 | –        |
| D10 | ensure() stores the change token before the rebuild or incremental apply completes, so if a callback throws, later ensure() calls accept a partially built or stale tree                      | packages/core/src/canvas/reach/reachTree.ts:69 (ensure)                                     |     2 |     2 | medium   |
| D11 | Coalesced reparenting can form a temporary parent cycle in cached records, so the depth walk loops forever and hangs the refresh                                                              | packages/core/src/canvas/reach/reachTree.ts:158 (Tree.apply)                                |     2 |     1 | high     |
| D12 | Copy bounds are computed from the pose before draw-time quantization, so a pose-dependent copy can be culled when the drawn copy is in view                                                   | packages/core/src/canvas/reach/sceneVisibility.ts:173                                       |     2 |     1 | medium   |
| D13 | Copies of children on another parallax layer are bounded by applying the container-plane affine directly to child-plane boxes, so visible copies can be culled                                | packages/core/src/canvas/reach/reachBoxes.ts:162                                            |     2 |     5 | medium   |
| D14 | The tree cache key holds only the sequence of scale pairs without layer ids, so after a layer reorder and zoom a tree with boxes measured at the wrong octave per layer is reused             | packages/core/src/canvas/reach/sceneVisibility.ts:240 (treeFor)                             |     2 |     5 | medium   |
| D15 | Custom paint bounds are measured with the view captured when the tree was built, so a painter that depends on the view origin is culled from stale boxes after panning within the same octave | packages/core/src/canvas/reach/sceneVisibility.ts:238 (treeFor)                             |     2 |     3 | medium   |
| D16 | Tile damage always measures paint at 1/16 scale, so screen-sized strokes on tiles baked below that scale extend past the damage box and leave stale pixels in neighboring tiles               | packages/core/src/canvas/reach/tileDamage.ts:18                                             |     2 |     2 | medium   |
| D17 | Moving a child can leave its old copied pixels in tiles, because damage misses the region where its container's copy was painted before the move                                              | packages/core/src/canvas/reach/reachTree.ts:105 (reportBox)                                 |     3 |     1 | medium   |
| D18 | Layer tags retain every overflow layer id, so the tag map grows as layers come and go                                                                                                         | packages/core/src/canvas/reach/sceneVisibility.ts:42 (createLayerTags)                      |     3 |     4 | low      |
| D19 | An explicitly camera-locked layer is keyed as a different plane, which disables tiles under ordinary clips                                                                                    | packages/core/src/canvas/reach/planeCrossings.ts:23 (planeKey)                              |     3 |     4 | low      |
| D20 | Time-dependent vertex colors are not detected as animated paint, so they freeze in already baked tiles                                                                                        | packages/core/src/canvas/reach/animatedPaint.ts:17 (createAnimatedPaintChanges)             |     4 |     3 | medium   |
| D21 | Changing a container's child list can leave stale tiles where the container paints its copies                                                                                                 | packages/core/src/canvas/reach/reachTree.ts:76 (ensure)                                     |     5 |     1 | medium   |
| D22 | Scaled copies can leave stale pixels on low-resolution tiles                                                                                                                                  | packages/core/src/canvas/reach/tileDamage.ts:79 (createSceneTileSources)                    |     5 |     2 | medium   |
| D23 | A live crossing can keep deleted crossings in the index indefinitely                                                                                                                          | packages/core/src/canvas/reach/planeCrossings.ts:61 (on)                                    |     5 |     1 | low      |
| D24 | Subtree pruning can remove visible level-of-detail paint                                                                                                                                      | packages/core/src/canvas/reach/sceneVisibility.ts:183 (sceneReachSource)                    |     5 |     1 | medium   |
| D25 | Removing the final parallax plane can strand deleted nodes in the crossing set                                                                                                                | packages/core/src/canvas/reach/planeCrossings.ts:52 (createPlaneCrossings)                  |     6 |     1 | low      |
| D26 | A declined rebuild leaves the old boxes accessible                                                                                                                                            | packages/core/src/canvas/reach/reachTree.ts:65 (Tree.ensure)                                |     6 |     1 | low      |
