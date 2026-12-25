# core.interactions.actions.part2: saturation

Repeated blind reviews of the area `core.interactions.actions.part2` (26 files, 2301 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.31. `skulkr scour report core.interactions.actions.part2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $1.80 |    $0.65 |     3.0 |
|   3 | claude |        3 |   2 |        5 |   4 |   1 |        7.0 |    2.0 |    53.3% | $1.15 |    $0.62 |     2.8 |
|   4 | claude |        1 |   1 |        6 |   5 |   1 |        9.8 |    3.8 |    63.0% | $0.98 |    $0.68 |     2.4 |
|   5 | claude |        1 |   1 |        7 |   6 |   1 |       13.0 |    6.0 |    69.2% | $0.94 |    $0.72 |     2.3 |
|   6 | claude |        4 |   3 |       10 |   9 |   0 |       40.0 |   30.0 |    71.4% | $0.97 |    $0.60 |     2.5 |
|   7 | claude |        2 |   0 |       10 |   8 |   1 |       22.0 |   12.0 |    54.9% | $0.84 |    $0.68 |     2.1 |
|   8 | claude |        4 |   2 |       12 |   8 |   3 |       21.3 |    9.3 |    40.1% | $0.86 |    $0.64 |     2.2 |
|   9 | claude |        3 |   1 |       13 |   8 |   4 |       20.1 |    7.1 |    33.9% | $1.21 |    $0.69 |     3.1 |
|  10 | claude |        4 |   0 |       13 |   6 |   5 |       16.2 |    3.2 |    20.3% | $1.07 |    $0.77 |     2.6 |
|  11 | claude |        1 |   0 |       13 |   6 |   4 |       17.1 |    4.1 |    20.4% | $1.59 |    $0.89 |     2.0 |
|  12 | codex  |        1 |   1 |       14 |   7 |   4 |       19.6 |    5.6 |    23.5% | $0.23 |    $0.84 |     0.1 |
|  13 | codex  |        5 |   5 |       19 |  12 |   4 |       35.6 |   16.6 |    35.5% | $0.32 |    $0.64 |     1.1 |
|  14 | codex  |        9 |   4 |       23 |  11 |   9 |       29.2 |    6.2 |    23.8% | $0.42 |    $0.54 |     1.8 |
|  15 | codex  |        6 |   0 |       23 |  10 |   5 |       32.3 |    9.3 |    19.9% | $0.34 |    $0.56 |     1.4 |
|  16 | codex  |        7 |   2 |       25 |  11 |   5 |       36.3 |   11.3 |    19.2% | $0.39 |    $0.53 |     1.4 |
|  17 | codex  |        7 |   1 |       26 |  11 |   5 |       37.4 |   11.4 |    17.1% | $0.41 |    $0.53 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       12 |       14.4 |    2.4 |    10.5% |       – |
| all sources    | Chao2     |        17 |       26 |       17.0 |  168.0 |    86.6% |       – |
| codex × claude | Chapman   |         – |       26 |      194.0 |  168.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                       | where                                                                                                                                                     | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Alignment treats a real half-unit offset as rounding error at a large world origin, because the tolerance scales with the absolute coordinate, leaving a visible misalignment when zoomed in                 | packages/core/src/interactions/actions/settleWithinRounding.ts:8                                                                                          |     1 |     1 |      0 | low      |
| D2  | inPlane remaps the whole drag trail with the current plane map when the camera moves, while the drag's start stays pinned at the press-time map, so trail and start disagree                                 | packages/core/src/interactions/actions/planeInput.ts:262 (trailCarrier), with packages/core/src/interactions/actions/planeInput.ts:236 (livePlane start0) |     2 |     0 |      2 | medium   |
| D3  | useStandardDeps' sources answer undefined for a key the caller left out, shadowing any source beneath instead of reading below                                                                               | packages/core/src/interactions/actions/useActionSet.ts:52 (useStandardDeps)                                                                               |     2 |     0 |      6 | medium   |
| D4  | resolveSpatialReference takes a non-numeric width/height as 0 instead of rejecting the malformed value                                                                                                       | packages/core/src/interactions/actions/spatialReference.ts:49 (resolveSpatialReference)                                                                   |     3 |     0 |      1 | low      |
| D5  | inPlane draws a radial insert preview's radius at the averaged scale under a plane that scales its axes differently                                                                                          | packages/core/src/interactions/actions/planeInput.ts:327 (insertExtrasFromPlane)                                                                          |     3 |     0 |      2 | low      |
| D6  | closeRun skips clearing previews and firing onRunEnd when the pose hold's drop throws                                                                                                                        | packages/core/src/interactions/actions/runLifecycle.ts:205 (closeRun)                                                                                     |     4 |     0 |      1 | low      |
| D7  | resolveSpatialReference accepts a negative width or height and returns an inverted rect instead of rejecting it                                                                                              | packages/core/src/interactions/actions/spatialReference.ts:49 (resolveSpatialReference)                                                                   |     5 |     0 |      1 | low      |
| D8  | useNotices throws when used outside a DepRegistryProvider, though its doc says it silently does nothing there                                                                                                | packages/core/src/interactions/actions/useNotices.ts:8 (useNotices)                                                                                       |     6 |     0 |      3 | medium   |
| D9  | inPlane overwrites a/b/center/radius/samples in every insert preview's extras, including a consumer kind's own extras                                                                                        | packages/core/src/interactions/actions/planeInput.ts:322 (insertExtrasFromPlane)                                                                          |     6 |     0 |      1 | low      |
| D10 | commitRunOps runs the transform followers on an empty batch, which finishTransformOps skips                                                                                                                  | packages/core/src/interactions/actions/runLifecycle.ts:115 (commitRunOps)                                                                                 |     6 |     0 |      2 | low      |
| D11 | YIELDS_TO only yields to an action registered in the same useActionSet call                                                                                                                                  | packages/core/src/interactions/actions/useActionSet.ts:107 (useActionSet)                                                                                 |     8 |     0 |      3 | medium   |
| D12 | resolveOverlays keeps a zero-area insert preview that has width or height                                                                                                                                    | packages/core/src/interactions/actions/resolveOverlays.ts:146 (resolveOverlays)                                                                           |     8 |     0 |      2 | low      |
| D13 | inPlane maps a drag affordance's fixedPoint with each frame's plane map, so a resize or rotate pivot drifts in the plane when the camera moves                                                               | packages/core/src/interactions/actions/planeInput.ts:222 (livePlane carry)                                                                                |     9 |     0 |      1 | low      |
| D14 | selectionSubtree marks a node visited before the path-only skip check, so an explicitly selected node reached first via a pose-derived selection is omitted, depending on selection order (shapeSources too) | packages/core/src/interactions/actions/selectionSubtree.ts:49 (and shapeSources :73)                                                                      |    12 |     1 |      0 | medium   |
| D15 | A behavior whose startup throws never receives cleanup                                                                                                                                                       | packages/core/src/interactions/actions/runLifecycle.ts:178 (runBehaviorStart)                                                                             |    13 |     5 |      0 | medium   |
| D16 | A parallax pencil stroke shifts its earlier samples when the camera moves                                                                                                                                    | packages/core/src/interactions/actions/planeInput.ts:256 (trailCarrier)                                                                                   |    13 |     4 |      0 | medium   |
| D17 | Moving a container with absolute poses leaves its children behind                                                                                                                                            | packages/core/src/interactions/actions/selectionSubtree.ts:135 (translateTargets)                                                                         |    13 |     4 |      0 | medium   |
| D18 | Transient transform claims a commit for an empty batch                                                                                                                                                       | packages/core/src/interactions/actions/runLifecycle.ts:104 (commitRunOps)                                                                                 |    13 |     4 |      0 | medium   |
| D19 | A follower that restores a dragged node to its original pose cannot preview that restoration                                                                                                                 | packages/core/src/interactions/actions/transformFinish.ts:160 (createTransformPreview)                                                                    |    13 |     5 |      0 | medium   |
| D20 | Custom insertion kinds escape the declared resolved overlay type                                                                                                                                             | packages/core/src/interactions/actions/resolveOverlays.ts:142 (resolveOverlays)                                                                           |    14 |     3 |      0 | medium   |
| D21 | Standard dep subscribers miss a replacement operand provider                                                                                                                                                 | packages/core/src/interactions/actions/useActionSet.ts:73 (useStandardDeps)                                                                               |    14 |     3 |      0 | medium   |
| D22 | A proposed preview subtree can throw when its outer parent disappears                                                                                                                                        | packages/core/src/interactions/actions/resolvePreviews.ts:102 (resolvePreviews)                                                                           |    14 |     1 |      0 | medium   |
| D23 | A stored group with a child dependency loses its resize and rotate targets                                                                                                                                   | packages/core/src/interactions/actions/selectionSubtree.ts:80 (allShapeSources)                                                                           |    14 |     2 |      0 | medium   |
| D24 | A closed transform preview still answers with follower data                                                                                                                                                  | packages/core/src/interactions/actions/transformFinish.ts:179 (createTransformPreview)                                                                    |    16 |     1 |      0 | low      |
| D25 | An empty derived container is omitted from shape transforms despite using its authored pose                                                                                                                  | packages/core/src/interactions/actions/selectionSubtree.ts:80 (allShapeSources)                                                                           |    16 |     1 |      0 | low      |
| D26 | Resize constraints are typed as receiving full poses but are handed synthetic boxes                                                                                                                          | packages/core/src/interactions/actions/resizeOptions.ts:15 (ResizeOptions)                                                                                |    17 |     1 |      0 | medium   |
