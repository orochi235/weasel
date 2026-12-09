# core.canvas.renderWorker: saturation

Repeated blind reviews of the area `core.canvas.renderWorker` (21 files, 2321 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.33. `skulkr scour report core.canvas.renderWorker` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources    | Chao2     |        11 |       16 |       11.0 |   39.0 |    70.9% |       – |
| codex × claude | Chapman   |         – |       16 |       55.0 |   39.0 |        – |       0 |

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
