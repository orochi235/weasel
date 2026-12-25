# core.canvas.renderWorker: saturation

Repeated blind reviews of the area `core.canvas.renderWorker` (26 files, 2321 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report core.canvas.renderWorker` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        3 |   3 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.49 |    $0.33 |     3.8 |
|   3 | claude |        4 |   2 |        7 |   5 |   2 |       11.2 |    4.2 |    39.7% | $1.15 |    $0.40 |     3.6 |
|   4 | claude |        2 |   1 |        8 |   5 |   3 |       11.1 |    3.1 |    32.5% | $0.94 |    $0.47 |     3.5 |
|   5 | claude |        4 |   2 |       10 |   7 |   1 |       18.4 |    8.4 |    43.6% | $1.24 |    $0.50 |     4.5 |
|   6 | claude |        3 |   2 |       12 |   8 |   2 |       25.3 |   13.3 |    40.4% | $1.26 |    $0.52 |     4.4 |
|   7 | claude |        5 |   1 |       13 |   7 |   3 |       20.0 |    7.0 |    26.6% | $0.85 |    $0.55 |     3.3 |
|   8 | claude |        4 |   2 |       15 |   9 |   2 |       32.7 |   17.7 |    31.3% | $1.43 |    $0.57 |     5.5 |
|   9 | claude |        3 |   0 |       15 |   7 |   4 |       20.4 |    5.4 |    20.4% | $1.00 |    $0.63 |     3.6 |
|  10 | claude |        3 |   0 |       15 |   6 |   4 |       19.1 |    4.1 |    15.8% | $0.72 |    $0.68 |     2.8 |
|  11 | codex  |        1 |   1 |       16 |   7 |   4 |       21.6 |    5.6 |    18.5% | $0.23 |    $0.65 |     0.1 |
|  12 | codex  |        5 |   5 |       21 |  12 |   4 |       37.5 |   16.5 |    29.0% | $0.19 |    $0.51 |     0.2 |
|  13 | codex  |       13 |  12 |       33 |  23 |   5 |       81.8 |   48.8 |    42.7% | $0.52 |    $0.34 |     2.4 |
|  14 | codex  |       12 |   3 |       36 |  18 |  12 |       48.5 |   12.5 |    25.5% | $0.48 |    $0.32 |     2.2 |
|  15 | codex  |       14 |   7 |       43 |  23 |  10 |       67.7 |   24.7 |    27.8% | $0.46 |    $0.28 |     2.1 |
|  16 | codex  |       11 |   1 |       44 |  20 |  11 |       61.0 |   17.0 |    20.9% | $0.45 |    $0.29 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       28 |       37.7 |    9.7 |    18.6% |       – |
| all sources    | Chao2     |        16 |       44 |       16.0 |  403.0 |    90.2% |       – |
| codex × claude | Chapman   |         – |       44 |      447.0 |  403.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                   | where                                                                                           | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A throwing settlement callback leaves an already removed request's promise pending forever and aborts a drain before later requests                                      | packages/core/src/canvas/renderWorker/requests.ts:42                                            |     1 |     1 |      0 | medium   |
| D2  | An image copy started before disposal still replies with a transferred bitmap after the worker is released, without closing the unused copy or catching transfer failure | packages/core/src/canvas/renderWorker/workerImages.ts:84                                        |     1 |     1 |      0 | low      |
| D3  | Animator calls queue without bound while the frame loop is stopped, then all replay in one frame                                                                         | packages/core/src/canvas/renderWorker/frameSync.ts:63 (createFrameSync queue)                   |     2 |     0 |      3 | medium   |
| D4  | Animation ops on a frame whose scene failed to load are dropped silently, with no error                                                                                  | packages/core/src/canvas/renderWorker/serveSceneRender.ts:177 (hostSceneRender frame)           |     2 |     0 |      7 | low      |
| D5  | A start that throws after the canvas transfer leaves the canvas unmarked, so every later hold throws instead of returning null                                           | packages/core/src/canvas/renderWorker/liveClients.ts:31 (holdRenderWorker)                      |     2 |     0 |      3 | low      |
| D6  | One uncloneable value in a frame blanks the worker canvas permanently, and the failed send schedules no retry                                                            | packages/core/src/canvas/renderWorker/frameSync.ts:43 (createFrameSync send)                    |     3 |     0 |      2 | medium   |
| D7  | A stack snapshot silently omits a worker's layers when that worker does not answer                                                                                       | packages/core/src/canvas/renderWorker/workerStack.ts:146 (snapshotStack)                        |     3 |     0 |      2 | medium   |
| D8  | A load that falls through to a disposed host's page never settles and waits forever                                                                                      | packages/core/src/canvas/renderWorker/workerImages.ts:20 (loadFromPages)                        |     4 |     0 |      3 | low      |
| D9  | A frame whose write throws after the scene diff is taken loses that diff permanently                                                                                     | packages/core/src/canvas/renderWorker/frameWriter.ts:84 (createFrameWriter.write)               |     5 |     0 |      3 | medium   |
| D10 | <SceneCanvas worker> drops the scene slot's lod options when painting                                                                                                    | packages/core/src/canvas/renderWorker/serveSceneRender.ts:209 (hostSceneRender.paint)           |     5 |     0 |      1 | medium   |
| D11 | The worker host replaces the realm's image loader and clears it on dispose, discarding a loader the worker module had set                                                | packages/core/src/canvas/renderWorker/workerImages.ts:68 (loadFromPage), :82 (dispose)          |     6 |     0 |      1 | low      |
| D12 | A stack id read silently drops a canvas whose buffer size differs, reporting its pixels as misses instead of null                                                        | packages/core/src/canvas/renderWorker/workerStack.ts:156 (readStackIds)                         |     6 |     0 |      1 | low      |
| D13 | The layer-group warning is remembered realm-wide by group id with no bound, so the set grows without limit                                                               | packages/core/src/canvas/renderWorker/workerStack.ts:66 (groupsFor)                             |     7 |     0 |      2 | low      |
| D14 | A late drawn { lost } reply for a frame that already timed out forces an extra whole-scene resend                                                                        | packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:203 (worker message listener)   |     8 |     0 |      1 | low      |
| D15 | A worker stack with no worker run reports status starting forever                                                                                                        | packages/core/src/canvas/renderWorker/workerHealth.ts:47 (combinedStatus)                       |     8 |     0 |      2 | low      |
| D16 | A snapshot reply arriving after its request timed out leaves its transferred bitmap unclosed                                                                             | packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:207 (snapshot message handling) |    11 |     1 |      0 | low      |
| D17 | Changing a group's registered layout makes the worker remove and re-add the node at the end, so its stacking order differs from the page                                 | packages/core/src/canvas/renderWorker/sceneMirror.ts:71                                         |    12 |     1 |      0 | medium   |
| D18 | A full resync calls loadState without the configured unknownKeys policy, so it throws on keys the first load skipped                                                     | packages/core/src/canvas/renderWorker/sceneMirror.ts:40                                         |    12 |     2 |      0 | medium   |
| D19 | Worker painting never supplies persistent LodState, so detail levels lose zoom hysteresis and flicker around thresholds                                                  | packages/core/src/canvas/renderWorker/serveSceneRender.ts:197                                   |    12 |     1 |      0 | medium   |
| D20 | Folding queued animation ops drops a pauseAll superseded by a later resumeAll across an intervening play, so the program starts with the animator unpaused               | packages/core/src/canvas/renderWorker/foldAnimationOp.ts:28                                     |    12 |     2 |      0 | medium   |
| D21 | A snapshot taken before the first successful paint returns a blank bitmap instead of null                                                                                | packages/core/src/canvas/renderWorker/serveSceneRender.ts:216                                   |    12 |     5 |      0 | medium   |
| D22 | A cyclic node payload defeats the uncloneable-value recovery, so an otherwise recoverable frame never reaches the worker                                                 | packages/core/src/canvas/renderWorker/cloneable.ts:21 (cloneablePart)                           |    13 |     4 |      0 | medium   |
| D23 | Worker color sampling uses live gesture overrides                                                                                                                        | packages/core/src/canvas/renderWorker/sampleScene.ts:49 (createSceneSampler)                    |    13 |     3 |      0 | medium   |
| D24 | Stopping a render client leaves its listeners attached to the Worker                                                                                                     | packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:209 (startSceneRenderWorker)    |    13 |     4 |      0 | medium   |
| D25 | A render port without listener removal can still accept init after teardown                                                                                              | packages/core/src/canvas/renderWorker/serveSceneRender.ts:274 (hostSceneRender)                 |    13 |     3 |      0 | medium   |
| D26 | A failed stack snapshot can abandon bitmaps from other runs without closing them                                                                                         | packages/core/src/canvas/renderWorker/workerStack.ts:187 (snapshotStack)                        |    13 |     1 |      0 | low      |
| D27 | Stopping a render host leaves its animations active                                                                                                                      | packages/core/src/canvas/renderWorker/serveSceneRender.ts:287 (hostSceneRender)                 |    13 |     2 |      0 | medium   |
| D28 | Color sampling drops the visible crossfade between LOD rungs                                                                                                             | packages/core/src/canvas/renderWorker/sampleScene.ts:53 (createSceneSampler)                    |    13 |     3 |      0 | medium   |
| D29 | A throwing image request leaves its waiter registered for the life of the host                                                                                           | packages/core/src/canvas/renderWorker/workerImages.ts:50 (loadFromPage)                         |    13 |     2 |      0 | low      |
| D30 | A refused frame can consume animation commands before the scene they target arrives                                                                                      | packages/core/src/canvas/renderWorker/serveSceneRender.ts:214 (frame)                           |    13 |     1 |      0 | medium   |
| D31 | Drawing-layer group warnings accumulate for the lifetime of a mounted stack                                                                                              | packages/core/src/canvas/renderWorker/workerStack.ts:84 (groupsFor)                             |    13 |     1 |      0 | low      |
| D32 | A tiled frame's ID read can use a newer scene than the pixels on screen                                                                                                  | packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (paintScene)                      |    13 |     1 |      0 | medium   |
| D33 | Color reads on shared hosts can use another canvas's pixel ratio                                                                                                         | packages/core/src/canvas/renderWorker/serveSceneRender.ts:315 (sample)                          |    13 |     3 |      0 | medium   |
| D34 | Color sampling can show updates from a frame the worker never painted                                                                                                    | packages/core/src/canvas/renderWorker/serveSceneRender.ts:320 (sample)                          |    14 |     3 |      0 | medium   |
| D35 | Folding a cancel-all silently drops queued animation programs that have scene effects                                                                                    | packages/core/src/canvas/renderWorker/foldAnimationOp.ts:27 (supersedes)                        |    14 |     1 |      0 | medium   |
| D36 | A tiled ID read can change the worker's remembered level-of-detail state                                                                                                 | packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (paintScene)                      |    14 |     2 |      0 | medium   |
| D37 | Cancelling a queued multi-run program drops its uncancelled runs                                                                                                         | packages/core/src/canvas/renderWorker/foldAnimationOp.ts:36 (foldAnimationOp)                   |    15 |     1 |      0 | medium   |
| D38 | Hosting on a MessagePort leaves inbound messages queued                                                                                                                  | packages/core/src/canvas/renderWorker/serveSceneRender.ts:284 (hostSceneRender)                 |    15 |     2 |      0 | medium   |
| D39 | A failed paint can publish LOD decisions the canvas never showed                                                                                                         | packages/core/src/canvas/renderWorker/serveSceneRender.ts:252 (hostSceneRender)                 |    15 |     2 |      0 | medium   |
| D40 | A lost LOD acknowledgement can leave page picking out of sync with the worker                                                                                            | packages/core/src/canvas/renderWorker/serveSceneRender.ts:252 (hostSceneRender)                 |    15 |     1 |      0 | medium   |
| D41 | A silent worker can stay in starting status without a frame                                                                                                              | packages/core/src/canvas/renderWorker/workerHealth.ts:96 (watchWorkerHealth)                    |    15 |     1 |      0 | medium   |
| D42 | Color sampling drops the worker's custom shader programs                                                                                                                 | packages/core/src/canvas/renderWorker/serveSceneRender.ts:201 (hostSceneRender)                 |    15 |     1 |      0 | medium   |
| D43 | Queued animation params can change after validation                                                                                                                      | packages/core/src/canvas/renderWorker/workerAnimator.ts:37 (workerAnimator)                     |    15 |     1 |      0 | medium   |
| D44 | Releasing an SVG while it is still loading can leave the worker's image request pending indefinitely                                                                     | packages/core/src/canvas/renderWorker/workerImages.ts:130 (answerImage)                         |    16 |     1 |      0 | medium   |
